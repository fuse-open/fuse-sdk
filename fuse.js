#!/usr/bin/env node
const { main } = require("./lib/cli")

main(process.argv.slice(2))
    .then(code => process.exit(code))
    .catch(e => {
        console.error(e && e.message || e)
        process.exit(1)
    })
