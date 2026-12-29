// SPDX-License-Identifier: GPL-3.0-only

.pragma library

// A name for a position from OpenStreetMap Nominatim (https://nominatim.org/release-docs/latest/api/Overview/):
// first a summit near the position, then a viewpoint (most lookout towers are tagged so), then the locality.
// Each step is one request; the usage policy (https://operations.osmfoundation.org/policies/nominatim/) allows at
// most one request per second and asks to cache results. The page sends the requests only when the user taps the
// button.

var server = "https://nominatim.openstreetmap.org/";

// the steps of a lookup: special phrases for a bounded search, then a reverse lookup
var steps = ["peak", "viewpoint", "locality"];

// half the size of the searched box in degrees: about 550 m each way in central Europe, a bit more than the
// 8-character locator square around the position
var halfLat = 0.005;
var halfLon = 0.0075;

var minimumInterval = 1100; // ms between two requests

var lastRequest = 0; // time of the last request in ms
var cache = {}; // name by locator

function stepUrl(step, lat, lon) {
    if (step === "locality") {
        return server + "reverse?format=jsonv2&zoom=14&lat=" + lat.toFixed(5) + "&lon=" + lon.toFixed(5);
    }
    var box = [(lon - halfLon).toFixed(5), (lat + halfLat).toFixed(5), (lon + halfLon).toFixed(5),
               (lat - halfLat).toFixed(5)].join(",");
    return server + "search?format=jsonv2&bounded=1&limit=10&q=" + step + "&viewbox=" + box;
}

// the name of the result of a search closest to the position, "" when there is none
function nearestName(results, lat, lon) {
    var name = "";
    var best = Infinity;
    if (!Array.isArray(results)) {
        return name;
    }
    for (var i = 0; i < results.length; i++) {
        var result = results[i];
        if (!result.name) {
            continue;
        }
        var dLat = parseFloat(result.lat) - lat;
        var dLon = (parseFloat(result.lon) - lon) * Math.cos(lat * Math.PI / 180);
        var distance = dLat * dLat + dLon * dLon;
        if (distance < best) {
            best = distance;
            name = result.name;
        }
    }
    return name;
}

// the name of the place of a reverse lookup, "" when there is none
function localityName(result) {
    if (result === null || typeof result !== "object" || result.error) {
        return "";
    }
    if (result.name) {
        return result.name;
    }
    var address = result.address || {};
    var keys = ["hamlet", "village", "suburb", "town", "city", "municipality"];
    for (var i = 0; i < keys.length; i++) {
        if (address[keys[i]]) {
            return address[keys[i]];
        }
    }
    return "";
}

// the name from the response of a step, "" when the step found nothing
function stepName(step, response, lat, lon) {
    return step === "locality" ? localityName(response) : nearestName(response, lat, lon);
}

// ms to wait before the next request
function waitTime(now) {
    return Math.max(0, lastRequest + minimumInterval - now);
}

function markRequest(now) {
    lastRequest = now;
}

// the cached name of a locator ("" = nothing found), null when it was not looked up yet
function cachedName(locator) {
    return cache.hasOwnProperty(locator) ? cache[locator] : null;
}

function remember(locator, name) {
    cache[locator] = name;
}
