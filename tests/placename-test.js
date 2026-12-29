// SPDX-License-Identifier: GPL-3.0-only
// Checks the place name lookup in qml/placename.js with saved Nominatim responses (tests/nominatim/, fetched
// 2026-12-29 for the 8-character locator squares of two public summits). Run: node tests/placename-test.js

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "..", "qml", "placename.js"), "utf8");
const context = {};
vm.runInNewContext(source.replace(".pragma library", ""), context);

function response(name) {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "nominatim", name + ".json"), "utf8"));
}

let failed = 0;
function check(name, got, expected) {
    if (JSON.stringify(got) !== JSON.stringify(expected)) {
        failed++;
        console.log("FAIL " + name + ":\n  got      " + JSON.stringify(got) + "\n  expected " + JSON.stringify(expected));
    }
}

// centres of JN89XG24 (Vartovna, lookout tower on a summit) and JN78LX08 (Čapí vrch)
const vartovna = [49.26875, 17.9375];
const capi = [48.99375, 14.92083];

check("search url", context.stepUrl("peak", vartovna[0], vartovna[1]),
      "https://nominatim.openstreetmap.org/search?format=jsonv2&bounded=1&limit=10&q=peak" +
      "&viewbox=17.93000,49.27375,17.94500,49.26375");
check("reverse url", context.stepUrl("locality", capi[0], capi[1]),
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=48.99375&lon=14.92083");

check("peak Vartovna", context.stepName("peak", response("search-peak-vartovna"), vartovna[0], vartovna[1]), "Vartovna");
check("viewpoint Vartovna", context.stepName("viewpoint", response("search-viewpoint-vartovna"), vartovna[0],
                                             vartovna[1]), "Vartovna");
check("peak Čapí vrch", context.stepName("peak", response("search-peak-capi"), capi[0], capi[1]), "Čapí vrch");
check("nothing found", context.stepName("viewpoint", response("search-empty"), capi[0], capi[1]), "");
check("locality with a name", context.stepName("locality", response("reverse-capi-z14"), capi[0], capi[1]),
      "V Koutech");
check("locality of a municipality", context.stepName("locality", response("reverse-vartovna-z14"), vartovna[0],
                                                     vartovna[1]), "Jasenná");

check("nearest named result", context.nearestName([
    { name: "", lat: "49.2688", lon: "17.9375" },
    { name: "Far", lat: "49.2730", lon: "17.9440" },
    { name: "Near", lat: "49.2690", lon: "17.9390" },
], vartovna[0], vartovna[1]), "Near");
check("error response", context.localityName({ error: "Unable to geocode" }), "");
check("address only", context.localityName({ name: "", address: { village: "Seninka", municipality: "X" } }),
      "Seninka");
check("not a list", context.nearestName({ error: "x" }, 0, 0), "");

context.markRequest(10000);
check("wait after a request", context.waitTime(10500), 600);
check("no wait", context.waitTime(12000), 0);

check("not cached yet", context.cachedName("JN89XG24"), null);
context.remember("JN89XG24", "Vartovna");
context.remember("JN78LX08", "");
check("cached name", context.cachedName("JN89XG24"), "Vartovna");
check("cached: nothing found", context.cachedName("JN78LX08"), "");

console.log(failed === 0 ? "all checks pass" : failed + " checks fail");
process.exit(failed ? 1 : 0);
