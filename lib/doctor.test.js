const test = require("node:test")
const assert = require("node:assert")
const path = require("path")
const doctor = require("./doctor")

// A machine made of a list of files (path -> contents) and command results.
function fakeSystem({ platform = "darwin", env = {}, files = {}, commands = {}, packages = {} } = {}) {
    const all = Object.keys(files)
    return {
        platform,
        env,
        home: "/home",
        cwd: "/work",
        nodeVersion: "22.1.0",
        exists: file => all.some(f => f === file || f.startsWith(file + path.sep)),
        read: file => typeof files[file] === "string" ? files[file] : null,
        list: dir => [...new Set(all.filter(f => f.startsWith(dir + path.sep))
            .map(f => f.substring(dir.length + 1).split(path.sep)[0]))],
        run: (command, args) => commands[[command, ...args].join(" ")] || { status: 1, stdout: "", stderr: "" },
        resolvePackage: name => packages[name] || null,
    }
}

const jdk = (dir, version) => ({
    [path.join(dir, "release")]: `JAVA_VERSION="${version}"\n`,
    [path.join(dir, "bin", "javac")]: "",
})

test("javaVersion reads the release file", () => {
    const sys = fakeSystem({ files: { ...jdk("/a", "21.0.5"), ...jdk("/b", "1.8.0_402"), ...jdk("/c", "25") } })
    assert.strictEqual(doctor.javaVersion(sys, "/a"), 21)
    assert.strictEqual(doctor.javaVersion(sys, "/b"), 8)
    assert.strictEqual(doctor.javaVersion(sys, "/c"), 25)
    assert.strictEqual(doctor.javaVersion(sys, "/none"), 0)
})

test("maxJavaForGradle", () => {
    assert.strictEqual(doctor.maxJavaForGradle("8.2"), 19)
    assert.strictEqual(doctor.maxJavaForGradle("8.5"), 21)
    assert.strictEqual(doctor.maxJavaForGradle("8.14.3"), 24)
    assert.strictEqual(doctor.maxJavaForGradle("9.9.1"), null)
})

test("findJdk prefers a recent JAVA_HOME, else Android Studio's", () => {
    const studio = "/Applications/Android Studio.app/Contents/jbr/Contents/Home"
    const files = { ...jdk("/old", "11.0.2"), ...jdk("/new", "21"), ...jdk(studio, "21.0.6") }

    assert.strictEqual(doctor.findJdk(fakeSystem({ files, env: { JAVA_HOME: "/new" } })).dir, "/new")

    const found = doctor.findJdk(fakeSystem({ files, env: { JAVA_HOME: "/old" } }))
    assert.strictEqual(found.dir, studio)
    assert.strictEqual(found.source, "Android Studio")

    assert.strictEqual(doctor.findJdk(fakeSystem({ files: jdk("/old", "11") })), null)
})

test("findAndroidSdk checks the variables, then the default place", () => {
    const sdk = "/home/Library/Android/sdk"
    const files = { [`${sdk}/platforms/android-35`]: "", [`${sdk}/build-tools/35.0.0`]: "" }
    assert.strictEqual(doctor.findAndroidSdk(fakeSystem({ files })), sdk)
    assert.strictEqual(doctor.findAndroidSdk(fakeSystem({ files, env: { ANDROID_HOME: "/missing" } })), sdk)
    assert.strictEqual(doctor.findAndroidSdk(fakeSystem()), null)
})

test("gradleVersion finds uno's wrapper properties", () => {
    const sys = fakeSystem({ files: {
        "/uno/lib/build/UnoCore/android/gradle/wrapper/gradle-wrapper.properties":
            "distributionUrl=https\\://services.gradle.org/distributions/gradle-8.2-all.zip\n",
    } })
    assert.strictEqual(doctor.gradleVersion(sys, "/uno"), "8.2")
})

test("checkPackages compares with the SDK's pins", () => {
    const pins = { dependencies: {
        "@fuse-open/uno": "3.0.0-beta.13", "@fuse-open/fuselibs": "3.0.0-beta.12", "@fuse-open/fuse-preview": "1.0.0" } }
    const packages = {
        "@fuse-open/uno": { dir: "/uno", version: "3.0.0-beta.13" },
        "@fuse-open/fuselibs": { dir: "/fl", version: "3.0.0-beta.11" },
    }
    const result = doctor.checkPackages(fakeSystem({ packages }), "/sdk", pins)
    assert.strictEqual(result.status, "fail")
    assert.match(result.detail, /fuselibs is 3.0.0-beta.11, not 3.0.0-beta.12; fuse-preview is missing/)
})

test("checkDotnet needs runtime 10", () => {
    const run = stdout => ({ "dotnet --list-runtimes": { status: 0, stdout } })
    const sys = (stdout) => fakeSystem({ platform: "linux", files: { dotnet: "" }, commands: { ...run(stdout) } })
    // Without fuse-preview the check falls back to 'dotnet' in the current directory.
    assert.strictEqual(doctor.checkDotnet(sys("Microsoft.NETCore.App 10.0.15 [/x]\n"), "/sdk").detail, "10.0.15")
    const old = doctor.checkDotnet(sys("Microsoft.NETCore.App 6.0.36 [/x]\nMicrosoft.NETCore.App 8.0.1 [/x]\n"), "/sdk")
    assert.strictEqual(old.status, "fail")
    assert.strictEqual(old.detail, "only 6.0.36, 8.0.1")
})

test("checkIos", () => {
    assert.strictEqual(doctor.checkIos(fakeSystem({ platform: "linux" }))[0].status, "info")
    assert.strictEqual(doctor.checkIos(fakeSystem())[0].detail, "not found")

    const xcode = "/Applications/Xcode.app/Contents/Developer"
    const commands = selected => ({
        "xcode-select -p": { status: 0, stdout: selected + "\n" },
        "xcodebuild -version": { status: 0, stdout: "Xcode 26.1\nBuild version 17B55\n" },
        "xcrun simctl list runtimes -j": { status: 0, stdout: JSON.stringify({ runtimes: [
            { platform: "iOS", isAvailable: true, version: "26.1" },
            { platform: "watchOS", isAvailable: true, version: "26.1" }] }) },
    })
    const files = { [path.join(xcode, "usr")]: "" }

    const good = doctor.checkIos(fakeSystem({ files, commands: commands(xcode) }))
    assert.deepStrictEqual(good.map(r => r.status), ["ok", "ok"])
    assert.strictEqual(good[1].detail, "iOS 26.1")

    // Xcode installed, but xcode-select points at the command line tools.
    const tools = doctor.checkIos(fakeSystem({ files, commands: commands("/Library/Developer/CommandLineTools") }))
    assert.deepStrictEqual(tools.map(r => r.status), ["ok", "warn", "ok"])
    assert.match(tools[1].fix, /sudo xcode-select -s \/Applications\/Xcode.app$/)
})

test("report counts problems and warnings", () => {
    const { text, failed } = doctor.report({ version: "1.0.0", sections: [
        ["A", [{ status: "ok", name: "x", detail: "1" }, { status: "fail", name: "y", detail: "2", fix: "do it" }]],
        ["B", [{ status: "warn", name: "z", detail: "3", fix: "maybe" }]],
    ] })
    assert.strictEqual(failed, 1)
    assert.match(text, /✗ y: 2\n {6}do it/)
    assert.match(text, /1 problem to fix, 1 warning\.$/)
})

test("checkAndroid fails a JDK too new for uno's Gradle", () => {
    const sdk = "/home/Library/Android/sdk"
    const files = {
        [`${sdk}/platforms/android-35`]: "", [`${sdk}/build-tools/35.0.0`]: "",
        [`${sdk}/licenses/android-sdk-license`]: "", [`${sdk}/platform-tools/adb`]: "",
        "/uno/lib/UnoCore/android/gradle/wrapper/gradle-wrapper.properties": "distributionUrl=gradle-8.2-all.zip",
        ...jdk("/jdk25", "25.0.1"),
    }
    const packages = { "@fuse-open/uno": { dir: "/uno", version: "x" } }
    const results = doctor.checkAndroid(fakeSystem({ files, packages, env: { JAVA_HOME: "/jdk25" } }), "/sdk")
    const jdkResult = results.find(r => r.name === "JDK")
    assert.strictEqual(jdkResult.status, "fail")
    assert.match(jdkResult.detail, /Gradle 8.2 runs on Java 19 at most/)
    assert.match(jdkResult.fix, /Set JAVA_HOME to a JDK 17-19/)
})
