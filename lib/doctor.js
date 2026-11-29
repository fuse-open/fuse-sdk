// 'fuse doctor': checks that the tools a Fuse build needs are installed, finding them the
// way uno and fuse-preview do, and says how to fix what is missing.
const fs = require("fs")
const os = require("os")
const path = require("path")
const { spawnSync } = require("child_process")

const MIN_NODE = 18
const MIN_DOTNET = 10
// The oldest JDK the Android Gradle Plugin accepts.
const MIN_JAVA = 17
const PACKAGES = ["@fuse-open/uno", "@fuse-open/fuselibs", "@fuse-open/fuse-preview"]

// The first Gradle version that runs on each Java version
// (https://docs.gradle.org/current/userguide/compatibility.html).
const GRADLE_FOR_JAVA = [[20, "8.3"], [21, "8.5"], [22, "8.8"], [23, "8.10"], [24, "8.14"], [25, "9.1"]]

// What the checks read from the machine; tests replace it.
function system() {
    return {
        platform: process.platform,
        env: process.env,
        home: os.homedir(),
        cwd: process.cwd(),
        nodeVersion: process.versions.node,
        exists: file => fs.existsSync(file),
        read: file => {
            try {
                return fs.readFileSync(file, "utf8")
            } catch {
                return null
            }
        },
        list: dir => {
            try {
                return fs.readdirSync(dir)
            } catch {
                return []
            }
        },
        run: (command, args, env) => {
            const result = spawnSync(command, args,
                { encoding: "utf8", timeout: 30000, env: env ? { ...process.env, ...env } : process.env })
            return { status: result.status, stdout: result.stdout || "", stderr: result.stderr || "" }
        },
        resolvePackage: (name, from) => {
            try {
                const file = require.resolve(`${name}/package.json`, from ? { paths: [from] } : undefined)
                return { dir: path.dirname(file), version: require(file).version }
            } catch {
                return null
            }
        },
    }
}

const ok = (name, detail) => ({ status: "ok", name, detail })
const warn = (name, detail, fix) => ({ status: "warn", name, detail, fix })
const fail = (name, detail, fix) => ({ status: "fail", name, detail, fix })
const info = (name, detail) => ({ status: "info", name, detail })

function major(version) {
    return parseInt(String(version).split(".")[0], 10) || 0
}

function compareVersions(a, b) {
    const pa = a.split(".").map(Number), pb = b.split(".").map(Number)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] || 0) - (pb[i] || 0)
        if (d)
            return d
    }
    return 0
}

function checkNode(sys) {
    const version = sys.nodeVersion
    return major(version) >= MIN_NODE
        ? ok("Node.js", version)
        : fail("Node.js", version, `Install Node.js ${MIN_NODE} or later from https://nodejs.org.`)
}

// fuse-preview has a list of the places .NET installs itself; use the same.
function checkDotnet(sys, sdk) {
    const name = ".NET"
    const preview = sys.resolvePackage("@fuse-open/fuse-preview", sdk)
    let candidates = []
    try {
        candidates = require(path.join(preview.dir, "lib", "run.js")).dotnetCandidates(sys.platform, sys.env, sys.home)
    } catch {
        candidates = [sys.platform === "win32" ? "dotnet.exe" : "dotnet"]
    }

    const install = sys.platform === "darwin" ? "brew install dotnet"
        : sys.platform === "win32" ? "winget install Microsoft.DotNet.Runtime.10"
        : "see https://dotnet.microsoft.com/download"
    const fix = `Install the .NET runtime ${MIN_DOTNET} or later: ${install}`

    const dotnet = candidates.find(file => sys.exists(file))
    if (!dotnet)
        return fail(name, "not found", fix)

    const result = sys.run(dotnet, ["--list-runtimes"])
    const versions = (result.stdout.match(/^Microsoft\.NETCore\.App (\S+)/gm) || [])
        .map(line => line.split(" ")[1])
    const usable = versions.filter(v => major(v) >= MIN_DOTNET).sort(compareVersions)

    if (usable.length)
        return ok(name, usable[usable.length - 1])
    return fail(name, versions.length ? `only ${versions.join(", ")}` : "no runtime found", fix)
}

// The SDK's packages must be the versions it was released with.
function checkPackages(sys, sdkDir, sdkPackage) {
    const found = [], wrong = []
    for (const name of PACKAGES) {
        const pkg = sys.resolvePackage(name, sdkDir)
        const expected = sdkPackage.dependencies[name]
        const short = name.replace("@fuse-open/", "")
        if (!pkg)
            wrong.push(`${short} is missing`)
        else if (expected && pkg.version !== expected)
            wrong.push(`${short} is ${pkg.version}, not ${expected}`)
        else
            found.push(`${short} ${pkg.version}`)
    }

    return wrong.length
        ? fail("Fuse SDK packages", wrong.join("; "), "Reinstall fuse-sdk (npm install).")
        : ok("Fuse SDK packages", found.join(", "))
}

// The .unoproj in the current directory or the closest parent.
function findProject(sys) {
    for (let dir = sys.cwd; ; dir = path.dirname(dir)) {
        const project = sys.list(dir).find(file => file.endsWith(".unoproj"))
        if (project)
            return path.join(dir, project)
        if (path.dirname(dir) === dir)
            return null
    }
}

function checkProject(sys, sdkPackage) {
    const project = findProject(sys)
    if (!project)
        return info("Project", "none in this directory")

    const dir = path.dirname(project)
    const sdk = sys.resolvePackage("fuse-sdk", dir)
    if (!sdk)
        return warn("Project", `${project} has no fuse-sdk installed`,
            `Run 'npm install --save-dev fuse-sdk@${sdkPackage.version}' in ${dir}.`)
    if (sdk.version !== sdkPackage.version)
        return warn("Project", `${project} uses fuse-sdk ${sdk.version}; this is ${sdkPackage.version}`,
            "Run 'npx fuse doctor' in the project to check the SDK it uses.")
    return ok("Project", project)
}

function isSdkDirectory(sys, dir) {
    return !!dir && sys.exists(path.join(dir, "platforms")) && sys.exists(path.join(dir, "build-tools"))
}

// As uno's AndroidToolchain.FindSdk.
function findAndroidSdk(sys) {
    for (const key of ["ANDROID_SDK", "ANDROID_HOME", "ANDROID_SDK_ROOT"])
        if (isSdkDirectory(sys, sys.env[key]))
            return sys.env[key]

    const candidates = sys.platform === "win32" ? [path.join(sys.env.LOCALAPPDATA || "", "Android", "Sdk")]
        : sys.platform === "darwin" ? [path.join(sys.home, "Library", "Android", "sdk")]
        : [path.join(sys.home, "Android", "Sdk"), path.join(sys.home, "Android", "sdk")]
    return candidates.find(dir => isSdkDirectory(sys, dir)) || null
}

// The major version in a JDK's "release" file, or 0 when it is unknown.
function javaVersion(sys, jdk) {
    const release = sys.read(path.join(jdk, "release"))
    const match = release && release.match(/^JAVA_VERSION="?([0-9]+)(?:\.([0-9]+))?/m)
    if (!match)
        return 0
    // Java 8 and older are "1.8".
    return match[1] === "1" ? parseInt(match[2], 10) : parseInt(match[1], 10)
}

function versionSorted(sys, dirs) {
    return dirs.sort((a, b) => javaVersion(sys, b) - javaVersion(sys, a) || (a < b ? -1 : a > b ? 1 : 0))
}

function subdirectories(sys, root) {
    return sys.list(root).map(name => path.join(root, name))
}

// As uno's AndroidToolchain.GetJdkCandidates.
function jdkCandidates(sys) {
    const home = sys.home
    const list = []
    if (sys.platform === "darwin") {
        list.push("/Applications/Android Studio.app/Contents/jbr/Contents/Home")
        for (const root of [path.join(home, "Library", "Java", "JavaVirtualMachines"), "/Library/Java/JavaVirtualMachines"])
            list.push(...versionSorted(sys, subdirectories(sys, root).map(dir => path.join(dir, "Contents", "Home"))))
    } else if (sys.platform === "win32") {
        const programFiles = sys.env.ProgramFiles || "C:\\Program Files"
        const localAppData = sys.env.LOCALAPPDATA || ""
        list.push(
            path.join(programFiles, "Android", "Android Studio", "jbr"),
            path.join(localAppData, "Android", "Android Studio", "jbr"),
            path.join(localAppData, "Programs", "Android Studio", "jbr"))
        for (const root of [path.join(programFiles, "Java"), path.join(programFiles, "Eclipse Adoptium"),
            path.join(programFiles, "Microsoft"), path.join(localAppData, "Programs", "Eclipse Adoptium")])
            list.push(...versionSorted(sys, subdirectories(sys, root)))
    } else {
        list.push(
            path.join(home, "android-studio", "jbr"),
            "/opt/android-studio/jbr",
            "/usr/local/android-studio/jbr",
            "/snap/android-studio/current/jbr",
            path.join(home, ".local", "share", "JetBrains", "Toolbox", "apps", "android-studio", "jbr"))
        list.push(...versionSorted(sys, subdirectories(sys, "/usr/lib/jvm")))
        list.push(...versionSorted(sys, subdirectories(sys, path.join(home, ".sdkman", "candidates", "java"))))
    }
    list.push(...versionSorted(sys, subdirectories(sys, path.join(home, ".jdks"))))
    return list
}

// The JDK uno builds with: JAVA_HOME unless it is known to be too old, else the first
// recent enough JDK in the usual places. Null when there is none.
function findJdk(sys) {
    const javaHome = sys.env.JAVA_HOME
    if (javaHome) {
        const version = javaVersion(sys, javaHome)
        if (version === 0 || version >= MIN_JAVA)
            return { dir: javaHome, version, source: "JAVA_HOME" }
    }

    const javac = sys.platform === "win32" ? "javac.exe" : "javac"
    const dir = jdkCandidates(sys).find(dir =>
        javaVersion(sys, dir) >= MIN_JAVA && sys.exists(path.join(dir, "bin", javac)))
    return dir ? { dir, version: javaVersion(sys, dir), source: dir.includes("jbr") ? "Android Studio" : null } : null
}

// A file anywhere below dir (a few levels deep), for files inside the uno package.
function findFile(sys, dir, name, depth = 6) {
    if (depth < 0)
        return null
    const entries = sys.list(dir)
    if (entries.includes(name))
        return path.join(dir, name)
    for (const entry of entries) {
        const found = findFile(sys, path.join(dir, entry), name, depth - 1)
        if (found)
            return found
    }
    return null
}

// The Gradle version uno's Android template uses, from its wrapper properties.
function gradleVersion(sys, unoDir) {
    const file = unoDir && findFile(sys, path.join(unoDir, "lib"), "gradle-wrapper.properties")
    const text = file && sys.read(file)
    const match = text && text.match(/gradle-([0-9.]+)-(?:all|bin)\.zip/)
    return match ? match[1] : null
}

// The newest Java the given Gradle runs on, or null when it is newer than this table knows.
function maxJavaForGradle(gradle) {
    let max = 19
    for (const [java, first] of GRADLE_FOR_JAVA) {
        if (compareVersions(gradle, first) < 0)
            return max
        max = java
    }
    return null
}

function checkAndroid(sys, sdkDir) {
    const results = []
    const sdk = findAndroidSdk(sys)
    const studio = "Install Android Studio (https://developer.android.com/studio) and open it once to install the SDK"

    if (!sdk) {
        results.push(fail("Android SDK", "not found", `${studio}, or set ANDROID_HOME to the SDK.`))
    } else {
        results.push(ok("Android SDK", sdk))

        if (!sys.exists(path.join(sdk, "licenses", "android-sdk-license")))
            results.push(fail("Android SDK licenses", "not accepted",
                `Run '${path.join(sdk, "cmdline-tools", "latest", "bin", "sdkmanager")} --licenses', or install a package in Android Studio's SDK Manager.`))

        const exe = sys.platform === "win32" ? ".exe" : ""
        if (!sys.exists(path.join(sdk, "platform-tools", "adb" + exe)))
            results.push(fail("adb", "not found", "Install 'Android SDK Platform-Tools' in Android Studio's SDK Manager."))

        const emulator = path.join(sdk, "emulator", "emulator" + exe)
        if (!sys.exists(emulator)) {
            results.push(warn("Android emulator", "not installed",
                "Install 'Android Emulator' in Android Studio's SDK Manager to use 'fuse preview android-emu'."))
        } else {
            const avds = sys.run(emulator, ["-list-avds"]).stdout.split(/\r?\n/)
                .map(line => line.trim()).filter(line => line && !line.startsWith("INFO"))
            results.push(avds.length
                ? ok("Android emulators", avds.join(", "))
                : warn("Android emulators", "none",
                    "Create one in Android Studio's Device Manager to use 'fuse preview android-emu'."))
        }
    }

    const jdk = findJdk(sys)
    if (!jdk) {
        results.push(fail("JDK", `no JDK ${MIN_JAVA} or later found`, `${studio}, which includes one, or set JAVA_HOME to a JDK.`))
        return results
    }

    const label = `Java ${jdk.version || "(unknown version)"}${jdk.source ? ` (${jdk.source})` : ""}`
    const uno = sys.resolvePackage("@fuse-open/uno", sdkDir)
    const gradle = gradleVersion(sys, uno && uno.dir)
    const max = gradle && maxJavaForGradle(gradle)

    if (jdk.version && max && jdk.version > max) {
        const fix = jdk.source === "JAVA_HOME"
            ? `Set JAVA_HOME to a JDK ${MIN_JAVA}-${max}, such as Android Studio's, or unset it.`
            : `Install a JDK ${MIN_JAVA}-${max} and set JAVA_HOME to it.`
        results.push(fail("JDK", `${label} at ${jdk.dir}; Gradle ${gradle} runs on Java ${max} at most`, fix))
    } else {
        results.push(ok("JDK", `${label} at ${jdk.dir}`))
    }

    return results
}

// As fuse-preview: DEVELOPER_DIR, then xcode-select when it points at an Xcode, then an
// Xcode in /Applications. Returns { dir, selected } with xcode-select's own answer.
function findXcode(sys) {
    const selected = sys.run("xcode-select", ["-p"]).stdout.trim()
    const env = sys.env.DEVELOPER_DIR
    if (env && sys.exists(env))
        return { dir: env, selected }
    if (selected.endsWith("/Contents/Developer"))
        return { dir: selected, selected }

    const apps = sys.list("/Applications").filter(app => /^Xcode.*\.app$/.test(app))
        .sort((a, b) => (a === "Xcode.app" ? 0 : 1) - (b === "Xcode.app" ? 0 : 1) || (a < b ? -1 : a > b ? 1 : 0))
    const dir = apps.length ? path.join("/Applications", apps[0], "Contents", "Developer") : null
    return { dir: dir && sys.exists(dir) ? dir : null, selected }
}

function checkIos(sys) {
    if (sys.platform !== "darwin")
        return [info("iOS", "building for iOS needs a Mac")]

    const results = []
    const xcode = findXcode(sys)
    if (!xcode.dir) {
        results.push(fail("Xcode", "not found", "Install Xcode from the App Store."))
        return results
    }

    const env = { DEVELOPER_DIR: xcode.dir }
    const version = sys.run("xcodebuild", ["-version"], env)
    if (version.status !== 0) {
        const text = version.stderr + version.stdout
        results.push(fail("Xcode", text.includes("license") ? "license not accepted" : "xcodebuild does not run",
            "Run 'sudo xcodebuild -runFirstLaunch' and accept the license."))
        return results
    }
    results.push(ok("Xcode", version.stdout.split("\n")[0].replace("Xcode ", "") + ` (${xcode.dir})`))

    // fuse-preview finds Xcode by itself, but 'fuse build ios' uses the selected one.
    if (xcode.dir !== xcode.selected && !sys.env.DEVELOPER_DIR)
        results.push(warn("xcode-select", `points at ${xcode.selected || "nothing"}`,
            `'fuse preview' works, but 'fuse build ios' needs: sudo xcode-select -s ${xcode.dir.replace(/\/Contents\/Developer$/, "")}`))

    const runtimes = sys.run("xcrun", ["simctl", "list", "runtimes", "-j"], env)
    let ios = []
    try {
        ios = JSON.parse(runtimes.stdout).runtimes
            .filter(runtime => runtime.platform === "iOS" && runtime.isAvailable)
            .map(runtime => runtime.version)
    } catch {
    }
    results.push(ios.length
        ? ok("iOS simulators", "iOS " + ios.join(", "))
        : warn("iOS simulators", "no iOS runtime installed",
            "Install one in Xcode > Settings > Components to use 'fuse preview ios-sim'."))

    return results
}

function checkAll(sys = system()) {
    const sdkDir = path.join(__dirname, "..")
    const sdkPackage = require(path.join(sdkDir, "package.json"))
    return {
        version: sdkPackage.version,
        sections: [
            ["Fuse SDK", [checkNode(sys), checkDotnet(sys, sdkDir), checkPackages(sys, sdkDir, sdkPackage), checkProject(sys, sdkPackage)]],
            ["Android", checkAndroid(sys, sdkDir)],
            ["iOS", checkIos(sys)],
        ],
    }
}

const MARKS = { ok: "✓", warn: "!", fail: "✗", info: "-" }

function report({ version, sections }) {
    const lines = [`fuse doctor (fuse-sdk ${version})`]
    let failed = 0, warned = 0

    for (const [title, results] of sections) {
        lines.push("", title)
        for (const result of results) {
            lines.push(`  ${MARKS[result.status]} ${result.name}: ${result.detail}`)
            if (result.fix)
                lines.push(`      ${result.fix}`)
            if (result.status === "fail")
                failed++
            if (result.status === "warn")
                warned++
        }
    }

    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`
    lines.push("", failed
        ? `${plural(failed, "problem")} to fix${warned ? `, ${plural(warned, "warning")}` : ""}.`
        : warned ? `No problems, ${plural(warned, "warning")}.` : "No problems found.")

    return { text: lines.join("\n"), failed }
}

async function doctor(args) {
    if (args.includes("-h") || args.includes("--help")) {
        console.log("Usage: fuse doctor\n\nChecks that the tools Fuse builds need are installed, and says how to fix what is missing.")
        return 0
    }
    if (args.length) {
        console.error(`Unexpected argument '${args[0]}'. Run 'fuse doctor --help' for usage.`)
        return 1
    }

    const { text, failed } = report(checkAll())
    console.log(text)
    return failed ? 1 : 0
}

module.exports = {
    doctor, checkAll, report, findJdk, findAndroidSdk, javaVersion, gradleVersion, maxJavaForGradle,
    checkDotnet, checkPackages, checkAndroid, checkIos,
}
