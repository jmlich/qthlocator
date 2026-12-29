/*
 * SPDX-License-Identifier: GPL-3.0-only
 *
 * Copyright (C) 2024  Jozef Mlich
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; version 3.
 *
 * qthlocator is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import QtQuick 2.7
import Lomiri.Components 1.3
import Lomiri.Components.Pickers 1.3
import Lomiri.Components.Popups 1.3
import QtQuick.Layouts 1.3
//import QtQuick.Controls 2.2
import "geom.js" as G
import "placename.js" as PlaceName
import com.github.jmlich.qthlocator 1.0


Page {
    id: addToLogPage

    property int rowIndex: -1
    property alias qsoDateTime: qsoDateTime.value;
    property alias band: band.text;
    property alias myCallSign: myCallSign.text;
    property alias myLocation: myLocation.text;
    property alias myPlace: myPlace.text;
    property alias myAltitude: myAltitude.text;
    property alias myGridSquare: myGridSquare.text;
    property alias stationCallSign: stationCallSign.text;
    property alias stationPlace: stationPlace.text;
    property alias stationGridSquare: stationGridSquare.text;
    property alias stationLocation: stationLocation.text;
    property alias comment: comment.text;

    property int lookupStep: -1 // index in PlaceName.steps while a lookup runs
    property string lookupLocator: ""
    property string lookupStatus: ""

    // looks up a name for your locator on OpenStreetMap; runs only when the user taps the button
    function startLookup() {
        var locator = myGridSquare.text.trim().toUpperCase()
        var cached = PlaceName.cachedName(locator)
        if (cached !== null) {
            finishLookup(cached)
            return
        }
        lookupLocator = locator
        lookupStep = 0
        lookupStatus = i18n.tr("Looking up the name on openstreetmap.org…")
        lookupTimer.interval = Math.max(1, PlaceName.waitTime(Date.now()))
        lookupTimer.start()
    }

    function finishLookup(name) {
        lookupStep = -1
        if (name !== "") {
            myPlace.text = name
            lookupStatus = i18n.tr("Name from openstreetmap.org, © OpenStreetMap contributors")
        } else {
            lookupStatus = i18n.tr("No name found")
        }
    }

    function sendLookupStep() {
        var step = PlaceName.steps[lookupStep]
        var corners = G.locatorToLatLon(lookupLocator) // [lon1, lat1, lon2, lat2]
        var lat = (corners[1] + corners[3]) / 2
        var lon = (corners[0] + corners[2]) / 2
        var request = new XMLHttpRequest()
        request.onreadystatechange = function() {
            if (request.readyState !== XMLHttpRequest.DONE) {
                return
            }
            if (request.status !== 200) {
                lookupStep = -1
                lookupStatus = i18n.tr("No connection to openstreetmap.org")
                return
            }
            var name = ""
            try {
                name = PlaceName.stepName(step, JSON.parse(request.responseText), lat, lon)
            } catch (e) {
                console.log("Unexpected answer from " + PlaceName.server + ": " + e)
            }
            if (name !== "" || lookupStep + 1 >= PlaceName.steps.length) {
                PlaceName.remember(lookupLocator, name)
                finishLookup(name)
                return
            }
            lookupStep++
            lookupTimer.interval = Math.max(1, PlaceName.waitTime(Date.now()))
            lookupTimer.start()
        }
        PlaceName.markRequest(Date.now())
        request.open("GET", PlaceName.stepUrl(step, lat, lon))
        request.send()
    }

    Timer {
        id: lookupTimer
        onTriggered: addToLogPage.sendLookupStep()
    }

    header: PageHeader {
        id: pageHeader
        title: i18n.tr('Contact details')
    }

    Grid {
        columns: 2
        anchors.top: pageHeader.bottom
        anchors.bottom: parent.bottom
        anchors.left: parent.left
        anchors.right: parent.right

        anchors.margins: units.gu(1)

        Label {
            text: i18n.tr('Date and time')
        }

        Component {
            id: dateTimeDialogComponent
            Dialog {
                id: dateTimeDialog
                title: i18n.tr("Select date and time")
                DatePicker {
                    id: datePicker
                    mode: "Years|Months|Days"
                    date: qsoDateTime.value
                    minimum: {
                        var d = new Date();
                        d.setFullYear(d.getFullYear() - 20);
                        return d;
                    }
                    maximum: {
                        var d = new Date();
                        d.setFullYear(d.getFullYear() + 20);
                        return d;
                    }
                }

                DatePicker {
                    id: timePicker
                    mode: "Hours|Minutes|Seconds"
                    date: qsoDateTime.value
                }

                Button {
                    text: i18n.tr("Set date and time")
                    onClicked: {
                        PopupUtils.close(dateTimeDialog)

                        const year = datePicker.date.getFullYear();
                        const month = datePicker.date.getMonth();
                        const day = datePicker.date.getDate();

                        const hours = timePicker.date.getHours();
                        const minutes = timePicker.date.getMinutes();
                        const seconds = timePicker.date.getSeconds();

                        qsoDateTime.value = new Date(year, month, day, hours, minutes, seconds);

                    }
                }
            }
        }

        Button {
            id: qsoDateTime
            property date value: new Date()
            text: value.toLocaleDateString(Qt.locale(), Locale.ShortFormat) + " " + value.toLocaleTimeString(Qt.locale, Locale.ShortFormat)
            onClicked: {
                onClicked: PopupUtils.open(dateTimeDialogComponent)
            }
        }

        Label {
            text: i18n.tr('Band')
        }

        TextField {
            id: band
            text: QthLocatorConfig.lastBand
            placeholderText: i18n.tr("e.g. PMR or UHF")
        }

        Label {
            text: i18n.tr('Your call sign')
        }

        TextField {
            id: myCallSign
            text: QthLocatorConfig.lastMyCallSign
        }

        Label {
            text: i18n.tr('Your station type')
        }

        TextField {
            id: myLocation
            text: QthLocatorConfig.lastMyLocation
            placeholderText: i18n.tr("home, mobile, or portable")
        }

        Label {
            text: i18n.tr('Your place')
        }

        Row {
            spacing: units.gu(1)

            TextField {
                id: myPlace
                text: (new Date(QthLocatorConfig.maxLogEntry).toDateString() === new Date(qsoDateTime.value).toDateString()) ? QthLocatorConfig.lastMyPlace : ''
                placeholderText: i18n.tr("e.g. Mount Everest")
            }

            // sends the centre of your locator square to openstreetmap.org
            Button {
                width: units.gu(5)
                iconName: "find"
                enabled: addToLogPage.lookupStep < 0 && /^[A-R]{2}[0-9]{2}[A-X]{2}([0-9]{2})?$/i.test(myGridSquare.text.trim())
                onClicked: addToLogPage.startLookup()
            }
        }

        Item {
            visible: addToLogPage.lookupStatus !== ""
            width: 1
            height: 1
        }

        Label {
            visible: addToLogPage.lookupStatus !== ""
            text: addToLogPage.lookupStatus
            textSize: Label.Small
            wrapMode: Text.Wrap
            width: myPlace.width + units.gu(6)
        }

        Label {
            text: i18n.tr('Your altitude')
        }
        TextField {
            id: myAltitude
            placeholderText: i18n.tr("in meters")
        }


        Label {
            text: i18n.tr('Your locator')
        }
        TextField {
            id: myGridSquare
            inputMethodHints: Qt.ImhUppercaseOnly | Qt.ImhNoPredictiveText
            font.capitalization: Font.AllUppercase
            placeholderText: i18n.tr("e.g. JN89GE")
        }


        Label {
            text: i18n.tr('Station call sign')
        }

        TextField {
            id: stationCallSign
            text: ""
        }

        Label {
            text: i18n.tr('Station type')
        }


        TextField {
            id: stationLocation
            placeholderText: i18n.tr("home, mobile, or portable")
        }

        Label {
            text: i18n.tr('Station place')
        }

        TextField {
            id: stationPlace
            placeholderText: i18n.tr("e.g. Mont Blanc")
        }


        Label {
            text: i18n.tr('Station locator')
        }

        TextField {
            id: stationGridSquare
            inputMethodHints: Qt.ImhUppercaseOnly | Qt.ImhNoPredictiveText
            font.capitalization: Font.AllUppercase
            placeholderText: i18n.tr("e.g. JN89GE")
        }


        Label {
            text: i18n.tr('Comment')
        }

        TextArea {
            id: comment
        }

        Button {
            text: i18n.tr('Save')
            onClicked: {

                var modelRow = {
                    qsoDateTime: qsoDateTime.value.toISOString(),
                    band: band.text,
                    myCallSign: myCallSign.text,
                    myLocation: myLocation.text,
                    myPlace: myPlace.text,
                    myAltitude: myAltitude.text,
                    myGridSquare: myGridSquare.text.toUpperCase(),
                    stationCallSign: stationCallSign.text,
                    stationPlace: stationPlace.text,
                    stationGridSquare: stationGridSquare.text.toUpperCase(),
                    stationLocation: stationLocation.text,
                    comment: comment.text,
                }

                if ((qsoDateTime.value > QthLocatorConfig.maxLogEntry) && qsoDateTime.value < new Date()) {
                    console.log("storing new values into cache" + JSON.stringify(modelRow, 0, 2))

                    var myPlaceText = myPlace.text // there were strange behaviour when Config value wasn't updated for some reason

                    QthLocatorConfig.maxLogEntry = qsoDateTime.value
                    QthLocatorConfig.lastBand = band.text
                    QthLocatorConfig.lastMyCallSign = myCallSign.text
                    QthLocatorConfig.lastMyLocation = myLocation.text
                    QthLocatorConfig.lastMyPlace = myPlaceText

                }

                if (rowIndex < 0) {
                    logModel.insert(0, modelRow)
                } else {
                    logModel.set(rowIndex, modelRow)
                }

                logModel.save();

                pageStack.pop();
            }
        }
    }
}
