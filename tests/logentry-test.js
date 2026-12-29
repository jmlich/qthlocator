// SPDX-License-Identifier: GPL-3.0-only
// Checks the quick entry parser in qml/logentry.js. Run: node tests/logentry-test.js

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "..", "qml", "logentry.js"), "utf8");
const context = {};
vm.runInNewContext(source.replace(".pragma library", ""), context);

// input, call sign, type, place, locator, current part
const cases = [
    ["", "", "", "", "", ""],
    ["pepa", "Pepa", "", "", "", "callSign"],
    ["pepa ", "Pepa", "", "", "", "callSign"],
    ["pepa klobouky m holy vrch jn99bb", "Pepa klobouky", "mobile", "Holy Vrch", "JN99BB", "locator"],
    ["pepa kurim p rozhledna vartovna jn89xg", "Pepa kurim", "portable", "Rozhledna Vartovna", "JN89XG", "locator"],
    ["Pepa Kuřim p Vartovna JN89XG", "Pepa Kuřim", "portable", "Vartovna", "JN89XG", "locator"],
    ["pepa p vartovna jn89xg", "Pepa", "portable", "Vartovna", "JN89XG", "locator"],
    ["pepa kurim p jn89xg", "Pepa kurim", "portable", "", "JN89XG", "locator"],
    ["pepa H jn89xg", "Pepa", "home", "", "JN89XG", "locator"],
    ["pepa /h jn89xg", "Pepa", "home", "", "JN89XG", "locator"],
    ["pepa kurim jn89xg", "Pepa kurim", "", "", "JN89XG", "locator"],
    ["Pepa Ku", "Pepa Ku", "", "", "", "callSign"],
    ["pepa jn89xg55", "Pepa", "", "", "JN89XG55", "locator"],
    ["jn89xg", "", "", "", "JN89XG", "locator"],
    ["ok1abc/P JN89XG", "OK1ABC", "portable", "", "JN89XG", "locator"],
    ["ok1abc m Sněžka", "OK1ABC", "mobile", "Sněžka", "", "place"],
    ["pepa p", "Pepa", "portable", "", "", "type"],
    ["pepa p sn", "Pepa", "portable", "Sn", "", "place"],
    ["pepa p vartovna jn8", "Pepa", "portable", "Vartovna", "JN8", "locator"],
    ["Pepa Kuřim JN89", "Pepa Kuřim", "", "", "JN89", "locator"],
];

let failed = 0;
for (const [input, callSign, type, place, locator, current] of cases) {
    const r = context.parse(input);
    const got = [r.stationCallSign, r.stationLocation, r.stationPlace, r.stationGridSquare, r.current];
    const expected = [callSign, type, place, locator, current];
    if (JSON.stringify(got) !== JSON.stringify(expected)) {
        failed++;
        console.log("FAIL '" + input + "': got " + JSON.stringify(got) + ", expected " + JSON.stringify(expected));
    }
}
console.log((cases.length - failed) + " of " + cases.length + " pass");
process.exit(failed ? 1 : 0);
