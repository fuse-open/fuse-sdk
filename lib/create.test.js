const test = require("node:test")
const assert = require("node:assert")
const fs = require("fs")
const os = require("os")
const path = require("path")
const { create, parseArgs, packageName } = require("./create")

function tempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), "fuse-create-"))
}

function quietly(fn) {
    const log = console.log, error = console.error
    const output = []
    console.log = console.error = (...args) => output.push(args.join(" "))
    return fn().finally(() => {
        console.log = log
        console.error = error
    }).then(code => ({ code, output: output.join("\n") }))
}

test("parseArgs", () => {
    assert.deepStrictEqual(parseArgs(["my-app"]), { directory: "my-app", template: "app", install: true, help: false })
    assert.strictEqual(parseArgs(["x", "-t", "example"]).template, "example")
    assert.strictEqual(parseArgs(["x", "--template=example"]).template, "example")
    assert.strictEqual(parseArgs(["x", "--no-install"]).install, false)
    assert.throws(() => parseArgs([]), /Give the directory/)
    assert.throws(() => parseArgs(["x", "-t"]), /needs a template name/)
    assert.throws(() => parseArgs(["x", "--nope"]), /Unknown option/)
    assert.throws(() => parseArgs(["x", "y"]), /Unexpected argument/)
})

test("packageName", () => {
    assert.strictEqual(packageName("My App"), "my-app")
    assert.strictEqual(packageName("_Hello.World"), "hello.world")
    assert.strictEqual(packageName("!!!"), "app")
})

test("creates the app template and installs", async () => {
    const dir = path.join(tempDir(), "My App")
    const installed = []
    const { code } = await quietly(() => create([dir], target => installed.push(target) && true))

    assert.strictEqual(code, 0)
    assert.deepStrictEqual(installed, [dir])
    assert.deepStrictEqual(fs.readdirSync(dir).sort(),
        [".gitignore", ".vscode", "MainView.ux", "My App.unoproj", "package.json", "tsconfig.json"])

    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"))
    assert.strictEqual(pkg.name, "my-app")
    assert.strictEqual(pkg.devDependencies["fuse-sdk"], require("../package.json").version)
})

test("creates the example template without installing", async () => {
    const dir = path.join(tempDir(), "showcase")
    const { code } = await quietly(() => create([dir, "-t", "example", "--no-install"], () => assert.fail("installed")))

    assert.strictEqual(code, 0)
    assert.ok(fs.existsSync(path.join(dir, "Logic.ts")))
    assert.ok(fs.existsSync(path.join(dir, "showcase.unoproj")))
})

test("refuses a directory that is not empty, and unknown templates", async () => {
    const dir = tempDir()
    fs.writeFileSync(path.join(dir, "file"), "")
    assert.strictEqual((await quietly(() => create([dir, "--no-install"]))).code, 1)

    const { code, output } = await quietly(() => create([path.join(dir, "new"), "-t", "nope", "--no-install"]))
    assert.strictEqual(code, 1)
    assert.match(output, /Templates: app, example/)
})

test("reports a failed install", async () => {
    const dir = path.join(tempDir(), "app")
    const { code, output } = await quietly(() => create([dir], () => false))
    assert.strictEqual(code, 1)
    assert.match(output, /'npm install' failed/)
})
