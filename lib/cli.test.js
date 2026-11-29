const test = require("node:test")
const assert = require("node:assert")
const { main, route, UNO_COMMANDS, PREVIEW_COMMANDS } = require("./cli")

test("help and version", () => {
    for (const args of [[], ["help"], ["-h"], ["--help"]])
        assert.deepStrictEqual(route(args), { action: "help" })
    assert.deepStrictEqual(route(["--version"]), { action: "version" })
})

test("preview passes the rest to fuse-preview", () => {
    assert.deepStrictEqual(route(["preview", "android", "ios-sim", "--lan"]),
        { tool: "fuse-preview", args: ["android", "ios-sim", "--lan"] })
})

test("preview commands keep their name", () => {
    for (const command of PREVIEW_COMMANDS)
        assert.deepStrictEqual(route([command, "x"]), { tool: "fuse-preview", args: [command, "x"] })
})

test("uno commands keep their name", () => {
    for (const command of UNO_COMMANDS)
        assert.deepStrictEqual(route([command, "-v"]), { tool: "uno", args: [command, "-v"] })
})

test("rebuild-packages runs uno doctor", () => {
    assert.deepStrictEqual(route(["rebuild-packages", "--configuration=Release"]),
        { tool: "uno", args: ["doctor", "--configuration=Release"] })
})

test("direct access to each tool", () => {
    assert.deepStrictEqual(route(["uno", "doctor"]), { tool: "uno", args: ["doctor"] })
    assert.deepStrictEqual(route(["fuse-preview", "--version"]), { tool: "fuse-preview", args: ["--version"] })
})

test("help for a command asks the tool", () => {
    assert.deepStrictEqual(route(["help", "build"]), { tool: "uno", args: ["build", "--help"] })
    assert.deepStrictEqual(route(["help", "preview"]), { tool: "fuse-preview", args: ["--help"] })
    assert.deepStrictEqual(route(["help", "tree"]), { tool: "fuse-preview", args: ["tree", "--help"] })
    assert.strictEqual(route(["help", "nope"]).action, "error")
})

test("create and doctor are fuse's own", () => {
    assert.deepStrictEqual(route(["create", "my-app", "-t", "example"]), { action: "create", args: ["my-app", "-t", "example"] })
    assert.deepStrictEqual(route(["doctor"]), { action: "doctor", args: [] })
    assert.deepStrictEqual(route(["help", "create"]), { action: "create", args: ["--help"] })
    assert.deepStrictEqual(route(["help", "doctor"]), { action: "doctor", args: ["--help"] })
    assert.deepStrictEqual(route(["uno", "create", "x"]), { tool: "uno", args: ["create", "x"] })
})

test("errors", () => {
    assert.match(route(["-v", "build"]).message, /Options go after the command/)
    assert.match(route(["android"]).message, /Unknown command 'android'/)
})

test("main runs the tool and returns its exit code", async () => {
    const calls = []
    const load = tool => args => {
        calls.push([tool, args])
        return Promise.resolve(3)
    }
    assert.strictEqual(await main(["build", "android"], load), 3)
    assert.deepStrictEqual(calls, [["uno", ["build", "android"]]])
    assert.strictEqual(await main(["nope"], load), 1)
})
