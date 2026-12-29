// SPDX-License-Identifier: GPL-3.0-only

.pragma library

// Quick entry of a contacted station: "CALL SIGN [p|m|h [PLACE]] LOCATOR",
// for example "Pepa Kuřim p Vartovna JN89XG" or "OK1ABC/P JN89XG55".

var stationTypes = { "p": "portable", "m": "mobile", "h": "home" };

var locatorRegex = /^[A-Ra-r]{2}\d{2}[A-Xa-x]{2}(\d{2})?$/;
var locatorStartRegex = /^[A-Ra-r]{2}\d/;
var typeRegex = /^\/?([pPmMhH])$/;
var callSignTypeRegex = /^(.*\d.*)\/([pPmMhH])$/; // OK1ABC/P

function capitalize(word) {
    if (/\d/.test(word)) {
        return word.toUpperCase(); // a call sign like OK1ABC
    }
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function joinWords(words, capitalizeAll) {
    var result = [];
    for (var i = 0; i < words.length; i++) {
        result.push((capitalizeAll || i === 0) ? capitalize(words[i]) : words[i]);
    }
    return result.join(" ");
}

// A started locator at the end (JN8) counts as the locator.
// Returns the station fields and "current", the part that the end of the text belongs to:
// "callSign", "type", "place", "locator", or "" when the text is empty.
function parse(text) {
    var tokens = text.trim().split(/\s+/).filter(function(token) { return token !== ""; });
    var result = {
        stationCallSign: "",
        stationLocation: "", // portable | mobile | home
        stationPlace: "",
        stationGridSquare: "",
        current: ""
    };
    if (tokens.length === 0) {
        return result;
    }

    var end = tokens.length;
    if (end > 1 && (locatorRegex.test(tokens[end - 1]) || locatorStartRegex.test(tokens[end - 1]))) {
        result.stationGridSquare = tokens[end - 1].toUpperCase();
        end -= 1;
    } else if (end === 1 && locatorRegex.test(tokens[0])) {
        result.stationGridSquare = tokens[0].toUpperCase();
        result.current = "locator";
        return result;
    }

    var typeIndex = -1;
    for (var i = 1; i < end; i++) {
        if (typeRegex.test(tokens[i])) {
            typeIndex = i;
            break;
        }
    }

    var callSignWords;
    var placeWords;
    if (typeIndex > 0) {
        callSignWords = tokens.slice(0, typeIndex);
        placeWords = tokens.slice(typeIndex + 1, end);
        result.stationLocation = stationTypes[typeRegex.exec(tokens[typeIndex])[1].toLowerCase()];
    } else {
        callSignWords = tokens.slice(0, end);
        placeWords = [];
        var suffix = end > 0 ? callSignTypeRegex.exec(callSignWords[end - 1]) : null;
        if (suffix) {
            callSignWords[end - 1] = suffix[1];
            result.stationLocation = stationTypes[suffix[2].toLowerCase()];
        }
    }
    result.stationCallSign = joinWords(callSignWords, false);
    result.stationPlace = joinWords(placeWords, true);

    var last = tokens.length - 1;
    if (result.stationGridSquare !== "") {
        result.current = "locator";
    } else if (last === typeIndex) {
        result.current = "type";
    } else if (typeIndex > 0) {
        result.current = "place";
    } else {
        result.current = "callSign";
    }
    return result;
}
