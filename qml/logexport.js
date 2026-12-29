// SPDX-License-Identifier: GPL-3.0-only

.pragma library

// Log export: the contact list for the diary form of cbpmr.cz/deniky and an ADX file (ADIF 3.1.5 in XML).
// A record is an object of the log model (see AddToLogPage.qml). Any field may be missing.

var locatorRegex = /^[A-Ra-r]{2}\d{2}([A-Xa-x]{2}(\d{2})?)?$/;

// station type as cbpmr writes it after the call sign
var typeMarks = {
    "portable": "/p", "p": "/p", "/p": "/p",
    "mobile": "/m", "m": "/m", "/m": "/m",
    "home": "/", "h": "/", "/h": "/", "/": "/"
};

var cbpmrBands = ["PMR", "CB", "HF", "VHF", "UHF", "SHF"];

// ADIF band enumeration, used when the band field holds one of these names
var adifBands = ["2190m", "630m", "560m", "160m", "80m", "60m", "40m", "30m", "20m", "17m", "15m", "12m", "10m", "8m",
                 "6m", "5m", "4m", "2m", "1.25m", "70cm", "33cm", "23cm", "13cm", "9cm", "6cm", "3cm", "1.25cm",
                 "6mm", "4mm", "2.5mm", "2mm", "1mm", "submm"];

var asciiLetters = {
    "á": "a", "ä": "a", "ą": "a", "č": "c", "ć": "c", "ď": "d", "é": "e", "ě": "e", "ë": "e", "ę": "e", "í": "i",
    "ĺ": "l", "ľ": "l", "ł": "l", "ň": "n", "ń": "n", "ó": "o", "ô": "o", "ö": "o", "ő": "o", "ŕ": "r", "ř": "r",
    "š": "s", "ś": "s", "ß": "ss", "ť": "t", "ú": "u", "ů": "u", "ü": "u", "ű": "u", "ý": "y", "ž": "z", "ź": "z",
    "ż": "z",
    "Á": "A", "Ä": "A", "Ą": "A", "Č": "C", "Ć": "C", "Ď": "D", "É": "E", "Ě": "E", "Ë": "E", "Ę": "E", "Í": "I",
    "Ĺ": "L", "Ľ": "L", "Ł": "L", "Ň": "N", "Ń": "N", "Ó": "O", "Ô": "O", "Ö": "O", "Ő": "O", "Ŕ": "R", "Ř": "R",
    "Š": "S", "Ś": "S", "Ť": "T", "Ú": "U", "Ů": "U", "Ü": "U", "Ű": "U", "Ý": "Y", "Ž": "Z", "Ź": "Z", "Ż": "Z"
};

// a field value as one line of text: "" for a missing value, line breaks and tabs become spaces
function text(value) {
    if (value === undefined || value === null) {
        return "";
    }
    return String(value).replace(/\s+/g, " ").trim();
}

function pad(number) {
    return (number < 10 ? "0" : "") + number;
}

// null when the record has no valid date
function recordDate(record) {
    if (!record.qsoDateTime) {
        return null;
    }
    var date = new Date(record.qsoDateTime);
    return isNaN(date.getTime()) ? null : date;
}

// local date as "yyyy-mm-dd", "" when the record has no valid date
function dateKey(record) {
    var date = recordDate(record);
    if (date === null) {
        return "";
    }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

// the dates of the log, newest first: [{ key: "2024-08-17", count: 12 }, ...]
function dates(records) {
    var counts = {};
    for (var i = 0; i < records.length; i++) {
        var key = dateKey(records[i]);
        if (key !== "") {
            counts[key] = (counts[key] || 0) + 1;
        }
    }
    var keys = Object.keys(counts).sort().reverse();
    var result = [];
    for (var j = 0; j < keys.length; j++) {
        result.push({ key: keys[j], count: counts[keys[j]] });
    }
    return result;
}

// the records of one date ("" = all records), oldest first; records without a valid date come last
function select(records, key) {
    var selected = [];
    for (var i = 0; i < records.length; i++) {
        if (key === "" || dateKey(records[i]) === key) {
            selected.push({ record: records[i], index: i });
        }
    }
    selected.sort(function(a, b) {
        var dateA = recordDate(a.record);
        var dateB = recordDate(b.record);
        if (dateA !== null && dateB === null) {
            return -1;
        }
        if (dateA === null && dateB !== null) {
            return 1;
        }
        if (dateA !== null && dateA.getTime() !== dateB.getTime()) {
            return dateA.getTime() - dateB.getTime();
        }
        return a.index - b.index; // keep the log order, sort() may not be stable
    });
    var result = [];
    for (var j = 0; j < selected.length; j++) {
        result.push(selected[j].record);
    }
    return result;
}

function typeMark(value) {
    var type = text(value);
    var mark = typeMarks[type.toLowerCase()];
    return mark !== undefined ? mark : type;
}

// whole meters, "" when the value is not a number
function altitude(value) {
    var meters = parseFloat(text(value));
    return isFinite(meters) ? String(Math.round(meters)) : "";
}

// cbpmr uses 6-character locators; anything else is kept as it is
function cbpmrLocator(value) {
    var locator = text(value);
    return locatorRegex.test(locator) ? locator.substring(0, 6).toUpperCase() : locator;
}

function cbpmrBand(value) {
    var band = text(value);
    return cbpmrBands.indexOf(band.toUpperCase()) >= 0 ? band.toUpperCase() : band;
}

// cbpmr separates the note with a semicolon, so no other semicolon may appear
function noSemicolon(value) {
    return text(value).replace(/;/g, ",");
}

function joinParts(parts) {
    return parts.filter(function(part) { return part !== ""; }).join(" ");
}

// the values for the diary form, from the first record: own call sign, type, place, altitude, locator,
// start date (d.m.yyyy) and time (HH:MM, local time, minutes rounded down to 5 as the form offers them) and band
function cbpmrHeader(records) {
    var header = { callSign: "", type: "", place: "", altitude: "", locator: "", date: "", time: "", band: "" };
    if (records.length === 0) {
        return header;
    }
    var first = records[0];
    header.callSign = text(first.myCallSign);
    header.type = typeMark(first.myLocation);
    header.place = text(first.myPlace);
    header.altitude = altitude(first.myAltitude);
    header.locator = cbpmrLocator(first.myGridSquare);
    var date = recordDate(first);
    if (date !== null) {
        header.date = date.getDate() + "." + (date.getMonth() + 1) + "." + date.getFullYear();
        header.time = pad(date.getHours()) + ":" + pad(date.getMinutes() - date.getMinutes() % 5);
    }
    header.band = cbpmrBand(first.band);
    return header;
}

// one contact per line: "[HH:MM ]CALL [/p|/m|/ ][PLACE ]LOCATOR[; NOTE]"; each own place, the first one too, starts
// with a line "---PLACE ALTITUDEm LOCATOR---", so the text says where every contact was made from
function cbpmrText(records) {
    var lines = [];
    var station = null;
    for (var i = 0; i < records.length; i++) {
        var record = records[i];
        var place = noSemicolon(record.myPlace);
        var locator = cbpmrLocator(record.myGridSquare);
        if (station === null || station.place !== place || station.locator !== locator) {
            var meters = altitude(record.myAltitude);
            var change = joinParts([place, meters !== "" ? meters + "m" : "", locator]);
            if (change !== "") {
                lines.push("---" + change + "---");
            }
        }
        station = { place: place, locator: locator };

        var date = recordDate(record);
        var line = joinParts([
            date !== null ? pad(date.getHours()) + ":" + pad(date.getMinutes()) : "",
            noSemicolon(record.stationCallSign),
            noSemicolon(typeMark(record.stationLocation)),
            noSemicolon(record.stationPlace),
            noSemicolon(cbpmrLocator(record.stationGridSquare))
        ]);
        var note = noSemicolon(record.comment);
        if (note !== "") {
            line += "; " + note;
        }
        if (line !== "") {
            lines.push(line);
        }
    }
    return lines.join("\n");
}

// ADIF String fields allow ASCII 32-126 only: letters with accents lose them, other characters become "?"
function ascii(value) {
    var result = "";
    for (var i = 0; i < value.length; i++) {
        var c = value.charAt(i);
        var code = value.charCodeAt(i);
        if (code >= 32 && code <= 126) {
            result += c;
        } else if (asciiLetters[c] !== undefined) {
            result += asciiLetters[c];
        } else if (code >= 0xD800 && code <= 0xDBFF) {
            result += "?";
            i++; // the second half of a surrogate pair
        } else {
            result += "?";
        }
    }
    return result;
}

function isAscii(value) {
    return /^[\x20-\x7E]*$/.test(value);
}

function xmlEscape(value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function adxField(lines, name, value) {
    if (value !== "") {
        lines.push("<" + name + ">" + xmlEscape(value) + "</" + name + ">");
    }
}

// a field of this app, for values that ADIF has no field for
function adxAppField(lines, name, value) {
    if (value !== "") {
        lines.push("<APP PROGRAMID=\"QTHLocator\" FIELDNAME=\"" + name + "\" TYPE=\"I\">" + xmlEscape(value) + "</APP>");
    }
}

// a String field (ASCII) plus its _INTL field when the value has other characters
function adxTextField(lines, name, intlName, value) {
    adxField(lines, name, ascii(value));
    if (!isAscii(value)) {
        adxField(lines, intlName, value);
    }
}

function adxLocator(value) {
    var locator = text(value);
    return locatorRegex.test(locator) ? locator.toUpperCase() : "";
}

function utcDate(date) {
    return date.getUTCFullYear() + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate());
}

function utcTime(date) {
    return pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds());
}

// ADX file (ADIF 3.1.5 in XML, UTF-8); "now" is the time of the export
function adx(records, now) {
    var lines = [
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
        "<ADX>",
        "<HEADER>",
        "<ADIF_VER>3.1.5</ADIF_VER>",
        "<CREATED_TIMESTAMP>" + utcDate(now) + " " + utcTime(now) + "</CREATED_TIMESTAMP>",
        "<PROGRAMID>QTHLocator</PROGRAMID>",
        "</HEADER>",
        "<RECORDS>"
    ];
    for (var i = 0; i < records.length; i++) {
        var record = records[i];
        lines.push("<RECORD>");
        var date = recordDate(record);
        if (date !== null) {
            adxField(lines, "QSO_DATE", utcDate(date));
            adxField(lines, "TIME_ON", utcTime(date));
        }

        var callSign = text(record.stationCallSign);
        adxField(lines, "CALL", ascii(callSign));
        if (!isAscii(callSign)) {
            adxAppField(lines, "CALL_INTL", callSign);
        }
        adxField(lines, "GRIDSQUARE", adxLocator(record.stationGridSquare));
        adxTextField(lines, "QTH", "QTH_INTL", text(record.stationPlace));
        adxAppField(lines, "STATION_TYPE", text(record.stationLocation));

        // PMR 446 is FM in the 70cm band; the exact channel is not known
        var band = text(record.band);
        if (band.toUpperCase() === "PMR") {
            adxField(lines, "BAND", "70cm");
            adxField(lines, "MODE", "FM");
            adxAppField(lines, "BAND", band);
        } else if (adifBands.indexOf(band.toLowerCase()) >= 0) {
            adxField(lines, "BAND", band.toLowerCase());
        } else {
            adxAppField(lines, "BAND", band);
        }

        var myCallSign = text(record.myCallSign);
        adxField(lines, "STATION_CALLSIGN", ascii(myCallSign));
        if (!isAscii(myCallSign)) {
            adxAppField(lines, "STATION_CALLSIGN_INTL", myCallSign);
        }
        adxField(lines, "MY_GRIDSQUARE", adxLocator(record.myGridSquare));
        adxField(lines, "MY_ALTITUDE", altitude(record.myAltitude));
        adxTextField(lines, "MY_CITY", "MY_CITY_INTL", text(record.myPlace));
        adxAppField(lines, "MY_STATION_TYPE", text(record.myLocation));
        adxTextField(lines, "COMMENT", "COMMENT_INTL", text(record.comment));
        lines.push("</RECORD>");
    }
    lines.push("</RECORDS>");
    lines.push("</ADX>");
    return lines.join("\n") + "\n";
}
