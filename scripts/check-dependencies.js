// Run before packing: the SDK must name exact versions of its dependencies.
// fuse-preview has the uno compiler built in, so it only works with the uno it was built
// for, and each fuse-sdk release is one tested set of uno, fuselibs and fuse-preview.
// Updating any of them means a new fuse-sdk release.
const package = require("../package.json")

const exact = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/

let failed = 0

for (const [name, version] of Object.entries(package.dependencies)) {
    if (!exact.test(version)) {
        console.error(`package.json: ${name} must have an exact version, not '${version}'`)
        failed++
    }
}

process.exit(failed ? 1 : 0)
