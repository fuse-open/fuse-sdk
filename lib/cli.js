// The 'fuse' command: one entry point for uno and fuse-preview. It only decides which tool
// runs and passes the arguments on unchanged, so each tool's own documentation stays valid.
const path = require("path")

const UNO_COMMANDS = [
    "update", "build", "no-build", "clean", "test",
    "config", "ls", "lint", "adb", "launch-apk", "open",
]

// fuse-preview's commands that talk to a running preview.
const PREVIEW_COMMANDS = [
    "tree", "inspect", "js", "stats", "design", "highlight",
    "bounds", "perf", "triggers", "network", "lsp",
]

const PACKAGES = {
    "uno": "@fuse-open/uno",
    "fuselibs": "@fuse-open/fuselibs",
    "fuse-preview": "@fuse-open/fuse-preview",
}

// What to do for the given arguments: { tool, args } to run a tool, or { action } for what
// 'fuse' does itself ("help", "version", "create" and "doctor" with their args, or "error"
// with a message).
function route(args) {
    const [command, ...rest] = args

    if (command === undefined || command === "help" && rest.length === 0 || command === "-h" || command === "--help")
        return { action: "help" }

    if (command === "--version")
        return { action: "version" }

    if (command === "help")
        return withHelp(route(rest.slice(0, 1)), rest[0])

    if (command === "create" || command === "doctor")
        return { action: command, args: rest }

    if (command === "preview")
        return { tool: "fuse-preview", args: rest }

    if (PREVIEW_COMMANDS.includes(command))
        return { tool: "fuse-preview", args }

    if (UNO_COMMANDS.includes(command))
        return { tool: "uno", args }

    if (command === "rebuild-packages")
        return { tool: "uno", args: ["doctor", ...rest] }

    if (command === "uno" || command === "fuse-preview")
        return { tool: command, args: rest }

    if (command.startsWith("-"))
        return error(`Unknown option '${command}'. Options go after the command, e.g. 'fuse build -v'.`)

    return error(`Unknown command '${command}'.`)
}

// 'fuse help <command>': the tool's own help for that command.
function withHelp(target, command) {
    if (target.action === "create" || target.action === "doctor")
        return { action: target.action, args: ["--help"] }
    if (!target.tool)
        return target
    if (command === "preview" || command === "uno" || command === "fuse-preview")
        return { tool: target.tool, args: ["--help"] }
    return { tool: target.tool, args: [...target.args, "--help"] }
}

function error(message) {
    return { action: "error", message: message + "\nRun 'fuse help' for the list of commands." }
}

function packageVersion(name) {
    try {
        return require(`${name}/package.json`).version
    } catch {
        return "not installed"
    }
}

function versions() {
    const lines = [`fuse-sdk ${require(path.join(__dirname, "..", "package.json")).version}`]
    for (const [tool, name] of Object.entries(PACKAGES))
        lines.push(`${tool} ${packageVersion(name)}`)
    return lines.join("\n")
}

const HELP = `Usage: fuse <command> [args ...]

Start
  create <directory>              Create a new app (--template example for a showcase)
  doctor                          Check that the tools builds need are installed

Preview (fuse-preview)
  preview <target>... [project]   Build, install and live-update the app
                                  Targets: android, android-emu, ios, ios-sim
  tree, inspect, js, stats        Look inside the running app
  design, highlight               Find the UX behind what is on screen
  bounds, perf, triggers, network Debugging aids in the running app
  lsp                             Language server for editors

Build (uno)
  build <target> [project]        Build the app (e.g. android, ios, dotnet, native)
  test [target] [paths ...]       Run unit tests
  clean [project]                 Delete build output
  update [project]                Update libraries and projects
  no-build, config, ls, lint      More uno commands
  adb, launch-apk, open           Android and platform helpers
  rebuild-packages                Rebuild the Uno packages ('uno doctor')

Other
  help <command>                  Help for a command
  uno <args ...>                  Run uno directly
  fuse-preview <args ...>         Run fuse-preview directly
  --version                       Show the versions of the SDK and its tools

Examples:
  fuse create my-app
  fuse preview android ios-sim
  fuse build android --run
  fuse help build`

function loadTool(tool) {
    return require(PACKAGES[tool])
}

// Runs 'fuse' with the given arguments and resolves to its exit code.
async function main(args, load = loadTool) {
    const target = route(args)

    switch (target.action) {
        case "help":
            console.log(HELP)
            return 0
        case "version":
            console.log(versions())
            return 0
        case "error":
            console.error(target.message)
            return 1
        case "create":
            return await require("./create").create(target.args)
        case "doctor":
            return await require("./doctor").doctor(target.args)
    }

    return await load(target.tool)(target.args)
}

module.exports = { main, route, UNO_COMMANDS, PREVIEW_COMMANDS }
