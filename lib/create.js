// 'fuse create': a new app from one of the templates, with fuse-sdk as a dev dependency.
const fs = require("fs")
const path = require("path")
const { spawnSync } = require("child_process")

const TEMPLATES = path.join(__dirname, "..", "templates")

const USAGE = `Usage: fuse create <directory> [options]

Creates a new app in <directory>, named after it, and installs its packages.

Options:
  -t, --template <name>  app (default): an empty app
                         example: pages showing animation, TypeScript and effects
  --no-install           do not run 'npm install' in the new app
  -h, --help             show this help`

class UsageError extends Error {}

function parseArgs(args) {
    const options = { directory: null, template: "app", install: true, help: false }

    for (let i = 0; i < args.length; i++) {
        const arg = args[i]
        if (arg === "-h" || arg === "--help")
            options.help = true
        else if (arg === "--no-install")
            options.install = false
        else if (arg === "-t" || arg === "--template") {
            if (i + 1 >= args.length)
                throw new UsageError(`${arg} needs a template name.`)
            options.template = args[++i]
        } else if (arg.startsWith("--template="))
            options.template = arg.substring("--template=".length)
        else if (arg.startsWith("-"))
            throw new UsageError(`Unknown option '${arg}'.`)
        else if (options.directory === null)
            options.directory = arg
        else
            throw new UsageError(`Unexpected argument '${arg}'.`)
    }

    if (!options.help && options.directory === null)
        throw new UsageError("Give the directory to create the app in, e.g. 'fuse create my-app'.")

    return options
}

function templateNames() {
    return fs.readdirSync(TEMPLATES).filter(name => fs.statSync(path.join(TEMPLATES, name)).isDirectory())
}

// npm package names are lower case, without spaces or most punctuation.
function packageName(name) {
    return name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[._-]+/, "") || "app"
}

// npm leaves .gitignore out of packages, so the templates have "gitignore".
function targetName(file, appName) {
    if (file === "gitignore")
        return ".gitignore"
    if (file === "_filename_.unoproj")
        return appName + ".unoproj"
    return file
}

function copyTemplate(source, target, appName, replacements) {
    fs.mkdirSync(target, { recursive: true })

    for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
        const from = path.join(source, entry.name)
        const to = path.join(target, targetName(entry.name, appName))

        if (entry.isDirectory()) {
            copyTemplate(from, to, appName, replacements)
            continue
        }

        let text = fs.readFileSync(from, "utf8")
        for (const [key, value] of Object.entries(replacements))
            text = text.split(key).join(value)
        fs.writeFileSync(to, text)
    }
}

function isEmptyOrMissing(dir) {
    try {
        return fs.readdirSync(dir).length === 0
    } catch (e) {
        if (e.code === "ENOENT")
            return true
        throw e
    }
}

// Creates the app and resolves to an exit code. 'install' runs npm in the new app.
async function create(args, install = npmInstall) {
    let options
    try {
        options = parseArgs(args)
    } catch (e) {
        if (!(e instanceof UsageError))
            throw e
        console.error(e.message)
        console.error("Run 'fuse create --help' for usage.")
        return 1
    }

    if (options.help) {
        console.log(USAGE)
        return 0
    }

    const templates = templateNames()
    if (!templates.includes(options.template)) {
        console.error(`There is no template named '${options.template}'. Templates: ${templates.join(", ")}.`)
        return 1
    }

    const target = path.resolve(options.directory)
    if (!isEmptyOrMissing(target)) {
        console.error(`${target} already exists and is not empty.`)
        return 1
    }

    const appName = path.basename(target)
    const sdkVersion = require("../package.json").version

    console.log(`Creating ${appName} in ${target}`)
    copyTemplate(path.join(TEMPLATES, options.template), target, appName, {
        "__NAME__": packageName(appName),
        "__SDK_VERSION__": sdkVersion,
    })

    if (options.install) {
        console.log("Installing packages (npm install)")
        if (!install(target)) {
            console.error(`\n'npm install' failed. Fix the problem above, then run it again in ${target}.`)
            return 1
        }
    }

    const cd = path.relative(process.cwd(), target) || "."
    console.log(`
Done. To preview the app:

  cd ${cd}${options.install ? "" : "\n  npm install"}
  npx fuse preview ${process.platform === "darwin" ? "ios-sim" : "android-emu"}

Run 'npx fuse doctor' if the build cannot find a tool it needs.`)
    return 0
}

function npmInstall(dir) {
    const result = spawnSync("npm", ["install"], {
        cwd: dir,
        stdio: "inherit",
        shell: process.platform === "win32",
    })
    return result.status === 0
}

module.exports = { create, parseArgs, packageName, USAGE }
