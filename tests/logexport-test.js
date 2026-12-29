// SPDX-License-Identifier: GPL-3.0-only
// Checks the log export in qml/logexport.js. Run: node tests/logexport-test.js

process.env.TZ = "Europe/Prague"; // the cbpmr text uses local time

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(path.join(__dirname, "..", "qml", "logexport.js"), "utf8");
const context = {};
vm.runInNewContext(source.replace(".pragma library", ""), context);

// A trip on 17 August 2024 (summer time, UTC+2), saved newest first like the app does, a winter record,
// a record saved before the parser fix (type and place swapped, the whole text in the locator) and broken records.
const log = [
    {
        qsoDateTime: "2024-08-17T09:40:00.000Z", band: "PMR", myCallSign: "Pepa Kuřim", myLocation: "portable",
        myPlace: "Smrk", myAltitude: "1124.4000244140625", myGridSquare: "JO70PV12", stationCallSign: "Hanička Hejnice",
        stationLocation: "", stationPlace: "", stationGridSquare: "JO70OV", comment: "59; slabě\nšum"
    },
    {
        qsoDateTime: "2024-08-17T06:15:30.000Z", band: "PMR", myCallSign: "Pepa Kuřim", myLocation: "portable",
        myPlace: "Ještěd", myAltitude: 1012.6, myGridSquare: "JO70LR33", stationCallSign: "Hanka Lhotka",
        stationLocation: "portable", stationPlace: "Ještěd", stationGridSquare: "jo70lr", comment: "5"
    },
    {
        qsoDateTime: "2024-08-17T06:05:00.000Z", band: "PMR", myCallSign: "Pepa Kuřim", myLocation: "portable",
        myPlace: "Ještěd", myAltitude: "1010", myGridSquare: "JO70LR33", stationCallSign: "Líša Sudislav",
        stationLocation: "home", stationPlace: "Sudislav", stationGridSquare: "JN89DX", comment: ""
    },
    {
        qsoDateTime: "2024-08-17T09:00:00.000Z", band: "PMR", myCallSign: "Pepa Kuřim", myLocation: "portable",
        myPlace: "Ještěd", myAltitude: "", myGridSquare: "JO70LR33", stationCallSign: "Jirka Hodonice",
        stationLocation: "mobile", stationPlace: "", stationGridSquare: "JN79FG", comment: "R&S <test> \"ok\""
    },
    {
        qsoDateTime: "2023-12-31T23:30:00.000Z", band: "2M", myCallSign: "OK1ABC", myLocation: "home",
        myPlace: "Brno", myAltitude: "abc", myGridSquare: "JN89HF", stationCallSign: "OK2XYZ",
        stationLocation: "portable", stationPlace: "Sněžka", stationGridSquare: "JO70TR", comment: "🙂"
    },
    {
        qsoDateTime: "2023-12-31T20:00:00.000Z", band: "CB", myCallSign: "Pepa", myLocation: "",
        myPlace: "", myAltitude: undefined, myGridSquare: "", stationCallSign: "",
        stationLocation: "Vartovna", stationPlace: "/p", stationGridSquare: "PEPA KUŘIM P VARTOVNA JN89XG", comment: ""
    },
    { qsoDateTime: "not a date", stationCallSign: "Nobody", stationGridSquare: "JN89" },
    {},
];

let failed = 0;
function check(name, got, expected) {
    if (JSON.stringify(got) !== JSON.stringify(expected)) {
        failed++;
        console.log("FAIL " + name + ":\n  got      " + JSON.stringify(got) + "\n  expected " + JSON.stringify(expected));
    }
}

check("dates", JSON.parse(JSON.stringify(context.dates(log))), [
    { key: "2024-08-17", count: 4 },
    { key: "2024-01-01", count: 1 },
    { key: "2023-12-31", count: 1 },
]);
check("dates of an empty log", JSON.parse(JSON.stringify(context.dates([]))), []);

const trip = context.select(log, "2024-08-17");
check("select one date, oldest first", trip.map(r => r.stationCallSign),
      ["Líša Sudislav", "Hanka Lhotka", "Jirka Hodonice", "Hanička Hejnice"]);
check("select all, records without a date last", context.select(log, "").map(r => r.stationCallSign),
      ["", "OK2XYZ", "Líša Sudislav", "Hanka Lhotka", "Jirka Hodonice", "Hanička Hejnice", "Nobody", undefined]);
check("select a date not in the log", context.select(log, "2020-01-01").length, 0);

check("header", JSON.parse(JSON.stringify(context.cbpmrHeader(trip))), {
    callSign: "Pepa Kuřim", type: "/p", place: "Ještěd", altitude: "1010", locator: "JO70LR",
    date: "17.8.2024", time: "08:05", band: "PMR"
});
check("header of no records", JSON.parse(JSON.stringify(context.cbpmrHeader([]))), {
    callSign: "", type: "", place: "", altitude: "", locator: "", date: "", time: "", band: ""
});
check("header of a record without fields", JSON.parse(JSON.stringify(context.cbpmrHeader([{}]))), {
    callSign: "", type: "", place: "", altitude: "", locator: "", date: "", time: "", band: ""
});
check("header time rounded down to 5 minutes", context.cbpmrHeader([{ qsoDateTime: "2024-08-17T06:09:59Z" }]).time,
      "08:05");
check("header band in lowercase", context.cbpmrHeader([{ band: "cb" }]).band, "CB");
check("header band not on cbpmr", context.cbpmrHeader([{ band: "70cm" }]).band, "70cm");

check("cbpmr text of the trip", context.cbpmrText(trip),
      "---Ještěd 1010m JO70LR---\n" +
      "08:05 Líša Sudislav / Sudislav JN89DX\n" +
      "08:15 Hanka Lhotka /p Ještěd JO70LR; 5\n" +
      "11:00 Jirka Hodonice /m JN79FG; R&S <test> \"ok\"\n" +
      "---Smrk 1124m JO70PV---\n" +
      "11:40 Hanička Hejnice JO70OV; 59, slabě šum");
check("cbpmr text of all records", context.cbpmrText(context.select(log, "")).split("\n"), [
    "21:00 Vartovna /p PEPA KUŘIM P VARTOVNA JN89XG",
    "---Brno JN89HF---",
    "00:30 OK2XYZ /p Sněžka JO70TR; 🙂",
    "---Ještěd 1010m JO70LR---",
    "08:05 Líša Sudislav / Sudislav JN89DX",
    "08:15 Hanka Lhotka /p Ještěd JO70LR; 5",
    "11:00 Jirka Hodonice /m JN79FG; R&S <test> \"ok\"",
    "---Smrk 1124m JO70PV---",
    "11:40 Hanička Hejnice JO70OV; 59, slabě šum",
    "Nobody JN89",
]);
check("cbpmr text of no records", context.cbpmrText([]), "");
check("station line without a place", context.cbpmrText([{ myGridSquare: "jn89xg24", stationGridSquare: "JN89DX" }]),
      "---JN89XG---\nJN89DX");
check("type letters", ["p", "M", "/h", "/", "Portable", "xyz"].map(t => context.typeMark(t)),
      ["/p", "/m", "/", "/", "/p", "xyz"]);

check("ascii", context.ascii("Příliš žluťoučký kůň úpěl ďábelské ódy ŁÓDŹ Größe 🙂 €"),
      "Prilis zlutoucky kun upel dabelske ody LODZ Grosse ? ?");

const expectedAdx = `<?xml version="1.0" encoding="UTF-8"?>
<ADX>
<HEADER>
<ADIF_VER>3.1.5</ADIF_VER>
<CREATED_TIMESTAMP>20241231 235959</CREATED_TIMESTAMP>
<PROGRAMID>QTHLocator</PROGRAMID>
</HEADER>
<RECORDS>
<RECORD>
<QSO_DATE>20240817</QSO_DATE>
<TIME_ON>060500</TIME_ON>
<CALL>Lisa Sudislav</CALL>
<APP PROGRAMID="QTHLocator" FIELDNAME="CALL_INTL" TYPE="I">Líša Sudislav</APP>
<GRIDSQUARE>JN89DX</GRIDSQUARE>
<QTH>Sudislav</QTH>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_TYPE" TYPE="I">home</APP>
<BAND>70cm</BAND>
<MODE>FM</MODE>
<APP PROGRAMID="QTHLocator" FIELDNAME="BAND" TYPE="I">PMR</APP>
<STATION_CALLSIGN>Pepa Kurim</STATION_CALLSIGN>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_CALLSIGN_INTL" TYPE="I">Pepa Kuřim</APP>
<MY_GRIDSQUARE>JO70LR33</MY_GRIDSQUARE>
<MY_ALTITUDE>1010</MY_ALTITUDE>
<MY_CITY>Jested</MY_CITY>
<MY_CITY_INTL>Ještěd</MY_CITY_INTL>
<APP PROGRAMID="QTHLocator" FIELDNAME="MY_STATION_TYPE" TYPE="I">portable</APP>
</RECORD>
<RECORD>
<QSO_DATE>20231231</QSO_DATE>
<TIME_ON>200000</TIME_ON>
<QTH>/p</QTH>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_TYPE" TYPE="I">Vartovna</APP>
<APP PROGRAMID="QTHLocator" FIELDNAME="BAND" TYPE="I">CB</APP>
<STATION_CALLSIGN>Pepa</STATION_CALLSIGN>
</RECORD>
<RECORD>
<QSO_DATE>20231231</QSO_DATE>
<TIME_ON>233000</TIME_ON>
<CALL>OK2XYZ</CALL>
<GRIDSQUARE>JO70TR</GRIDSQUARE>
<QTH>Snezka</QTH>
<QTH_INTL>Sněžka</QTH_INTL>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_TYPE" TYPE="I">portable</APP>
<BAND>2m</BAND>
<STATION_CALLSIGN>OK1ABC</STATION_CALLSIGN>
<MY_GRIDSQUARE>JN89HF</MY_GRIDSQUARE>
<MY_CITY>Brno</MY_CITY>
<APP PROGRAMID="QTHLocator" FIELDNAME="MY_STATION_TYPE" TYPE="I">home</APP>
<COMMENT>?</COMMENT>
<COMMENT_INTL>🙂</COMMENT_INTL>
</RECORD>
<RECORD>
<QSO_DATE>20240817</QSO_DATE>
<TIME_ON>090000</TIME_ON>
<CALL>Jirka Hodonice</CALL>
<GRIDSQUARE>JN79FG</GRIDSQUARE>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_TYPE" TYPE="I">mobile</APP>
<BAND>70cm</BAND>
<MODE>FM</MODE>
<APP PROGRAMID="QTHLocator" FIELDNAME="BAND" TYPE="I">PMR</APP>
<STATION_CALLSIGN>Pepa Kurim</STATION_CALLSIGN>
<APP PROGRAMID="QTHLocator" FIELDNAME="STATION_CALLSIGN_INTL" TYPE="I">Pepa Kuřim</APP>
<MY_GRIDSQUARE>JO70LR33</MY_GRIDSQUARE>
<MY_CITY>Jested</MY_CITY>
<MY_CITY_INTL>Ještěd</MY_CITY_INTL>
<APP PROGRAMID="QTHLocator" FIELDNAME="MY_STATION_TYPE" TYPE="I">portable</APP>
<COMMENT>R&amp;S &lt;test&gt; &quot;ok&quot;</COMMENT>
</RECORD>
<RECORD>
<CALL>Nobody</CALL>
<GRIDSQUARE>JN89</GRIDSQUARE>
</RECORD>
<RECORD>
</RECORD>
</RECORDS>
</ADX>
`;
const adxRecords = [log[2], log[5], log[4], log[3], log[6], log[7]];
const adx = context.adx(adxRecords, new Date("2024-12-31T23:59:59Z"));
check("adx", adx.split("\n"), expectedAdx.split("\n"));

check("adx of no records", context.adx([], new Date("2024-01-02T03:04:05Z")),
      "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<ADX>\n<HEADER>\n<ADIF_VER>3.1.5</ADIF_VER>\n" +
      "<CREATED_TIMESTAMP>20240102 030405</CREATED_TIMESTAMP>\n<PROGRAMID>QTHLocator</PROGRAMID>\n</HEADER>\n" +
      "<RECORDS>\n</RECORDS>\n</ADX>\n");

check("byte length", ["", "abc", "Kuřim", "€", "🙂"].map(v => context.byteLength(v)),
      ["", "abc", "Kuřim", "€", "🙂"].map(v => Buffer.byteLength(v, "utf8")));

const expectedAdi = `QTH Locator log export
<ADIF_VER:5>3.1.5
<CREATED_TIMESTAMP:15>20241231 235959
<PROGRAMID:10>QTHLocator
<EOH>

<QSO_DATE:8>20240817
<TIME_ON:6>060500
<CALL:13>Lisa Sudislav
<GRIDSQUARE:6>JN89DX
<QTH:8>Sudislav
<APP_QTHLocator_STATION_TYPE:4>home
<BAND:4>70cm
<MODE:2>FM
<APP_QTHLocator_BAND:3>PMR
<STATION_CALLSIGN:10>Pepa Kurim
<MY_GRIDSQUARE:8>JO70LR33
<MY_ALTITUDE:4>1010
<MY_CITY:6>Jested
<APP_QTHLocator_MY_STATION_TYPE:8>portable
<EOR>

<QSO_DATE:8>20231231
<TIME_ON:6>200000
<QTH:2>/p
<APP_QTHLocator_STATION_TYPE:8>Vartovna
<APP_QTHLocator_BAND:2>CB
<STATION_CALLSIGN:4>Pepa
<EOR>

<QSO_DATE:8>20231231
<TIME_ON:6>233000
<CALL:6>OK2XYZ
<GRIDSQUARE:6>JO70TR
<QTH:6>Snezka
<APP_QTHLocator_STATION_TYPE:8>portable
<BAND:2>2m
<STATION_CALLSIGN:6>OK1ABC
<MY_GRIDSQUARE:6>JN89HF
<MY_CITY:4>Brno
<APP_QTHLocator_MY_STATION_TYPE:4>home
<COMMENT:1>?
<EOR>

<QSO_DATE:8>20240817
<TIME_ON:6>090000
<CALL:14>Jirka Hodonice
<GRIDSQUARE:6>JN79FG
<APP_QTHLocator_STATION_TYPE:6>mobile
<BAND:4>70cm
<MODE:2>FM
<APP_QTHLocator_BAND:3>PMR
<STATION_CALLSIGN:10>Pepa Kurim
<MY_GRIDSQUARE:8>JO70LR33
<MY_CITY:6>Jested
<APP_QTHLocator_MY_STATION_TYPE:8>portable
<COMMENT:15>R&S <test> "ok"
<EOR>

<CALL:6>Nobody
<GRIDSQUARE:4>JN89
<EOR>

<EOR>
`;
const adi = context.adi(adxRecords, new Date("2024-12-31T23:59:59Z"));
check("adi", adi.split("\n"), expectedAdi.split("\n"));
check("adi is ASCII", /^[\x0A\x20-\x7E]*$/.test(adi), true);

// every field: the length is the byte count of the value up to the next line break, and each record ends with <EOR>
let fieldErrors = [];
for (const line of adi.split("\n")) {
    const match = /^<([A-Za-z_]+):(\d+)>(.*)$/.exec(line);
    if (match && Buffer.byteLength(match[3], "utf8") !== Number(match[2])) {
        fieldErrors.push(line);
    }
}
check("adi field lengths", fieldErrors, []);
check("adi records", adi.split("<EOR>").length - 1, adxRecords.length);
check("adi header ends before the first field", adi.indexOf("<EOH>") < adi.indexOf("<QSO_DATE"), true);
check("adi of no records", context.adi([], new Date("2024-01-02T03:04:05Z")),
      "QTH Locator log export\n<ADIF_VER:5>3.1.5\n<CREATED_TIMESTAMP:15>20240102 030405\n" +
      "<PROGRAMID:10>QTHLocator\n<EOH>\n");

console.log(failed === 0 ? "all checks pass" : failed + " checks fail");
process.exit(failed ? 1 : 0);
