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
//import QtQuick.Controls 2.2
import QtQuick.Layouts 1.3
import Qt.labs.settings 1.0
import "geom.js" as G
import "logentry.js" as LogEntry
import QtPositioning 5.12
import com.github.jmlich.qthlocator 1.0

MainView {
    id: root
    objectName: 'mainView'
    applicationName: 'com.github.jmlich.qthlocator'
    automaticOrientation: true

    width: units.gu(45)
    height: units.gu(75)

    ListModel {
        id: logModel

        onDataChanged: {
            console.log("logModel changed " + count)
        }

        function save() {
            var arr = []
            for (var i = 0; i < count; i++) {
                var item = get(i);
                arr.push(item);
            }
//            console.log(JSON.stringify(arr, 0, 2))
            QthLocatorConfig.logModel = JSON.stringify(arr)
        }

        function load() {
            var data = JSON.parse(QthLocatorConfig.logModel)

            logModel.clear()
            for (var i = 0; i < data.length; i++) {
                logModel.append(data[i]);
            }
        }
    }


    Component.onCompleted: {
        logModel.load()
    }


    PageStack {
        id: pageStack
        Component.onCompleted: push(mainPage)
        Page {
            id: mainPage
            anchors.fill: parent

            header: PageHeader {
                id: header
                title: i18n.tr('QTH Locator')
                trailingActionBar.actions: [
                    Action {
                        iconName: "view-list-symbolic"
                        name: i18n.tr('Log')
                        onTriggered: {
                            pageStack.push(Qt.resolvedUrl('LogPage.qml'));
                        }
                    }
                ]
            }

            Column {
                id: infoColumn
                anchors {
                    top: header.bottom
                    left: parent.left
                    right: parent.right
                    topMargin: units.gu(1)
                    bottomMargin: units.gu(1)
                }
                spacing: units.gu(0.5)

                Label {
                    text: i18n.tr('Your position')
                    font.bold: true
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }
                Label {
                    text: i18n.tr('Latitude: %1').arg(map.currentPositionShow ? map.currentPositionLat : '??')
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }
                Label {
                    text: i18n.tr('Longitude: %1').arg(map.currentPositionShow ? map.currentPositionLon : '??')
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }
                Label {
                    id: gpsLocator
                    property string gpsLocatorValue: map.currentPositionShow ? G.calcLocator(map.currentPositionLon, map.currentPositionLat) : ''
                    text: i18n.tr('QTH: <b>%1</b>%2').arg(gpsLocatorValue.substring(0, 6)).arg(gpsLocatorValue.substring(6))
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }

                Label {
                    text: i18n.tr('Contacted Station (callsign, grid square)')
                font.bold: true
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }
                TextField {
                    id: targetEntry
                    width: parent.width / 2
                    placeholderText: "Pepa Kuřim p Vartovna JN8.XG"

                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }

                    onTextChanged: {
                        var regex = /([a-zA-Z]{2}\d{2}[a-zA-Z]{2}(\d{2})?)/;
                        var match = regex.exec(targetEntry.text);
                        if (match) {
                            map.setTargetLocator(match[1]);
                        }
                    }
                }

                // the four parts of the entry; the part that the end of the text belongs to has a thick frame
                Row {
                    id: entryParts
                    property var parsed: LogEntry.parse(targetEntry.text)
                    spacing: units.gu(0.5)
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }

                    Repeater {
                        model: [
                            { key: "callSign", field: "stationCallSign", title: i18n.tr("Call sign"), hint: i18n.tr("e.g. Pepa") },
                            { key: "type", field: "stationLocation", title: i18n.tr("Type"), hint: "p, m, h" },
                            { key: "place", field: "stationPlace", title: i18n.tr("Place"), hint: i18n.tr("e.g. Vartovna") },
                            { key: "locator", field: "stationGridSquare", title: i18n.tr("Locator"), hint: i18n.tr("e.g. JN89XG") }
                        ]

                        Rectangle {
                            property bool isCurrent: entryParts.parsed.current === modelData.key
                                                     || (entryParts.parsed.current === "" && modelData.key === "callSign")
                            property string value: entryParts.parsed[modelData.field]
                            width: (entryParts.width - 3 * entryParts.spacing) / 4
                            height: partColumn.height + units.gu(1)
                            radius: units.gu(0.5)
                            color: "transparent"
                            border.width: isCurrent ? units.dp(3) : units.dp(1)
                            border.color: isCurrent ? theme.palette.normal.focus : theme.palette.normal.base

                            Column {
                                id: partColumn
                                anchors {
                                    left: parent.left
                                    right: parent.right
                                    verticalCenter: parent.verticalCenter
                                    margins: units.gu(0.5)
                                }
                                Label {
                                    width: parent.width
                                    text: modelData.title
                                    textSize: Label.XSmall
                                    font.bold: isCurrent
                                    elide: Text.ElideRight
                                }
                                Label {
                                    width: parent.width
                                    text: value !== "" ? value : modelData.hint
                                    color: value !== "" ? theme.palette.normal.baseText : theme.palette.normal.backgroundTertiaryText
                                    textSize: Label.Small
                                    elide: Text.ElideRight
                                }
                            }
                        }
                    }
                }

                Label {
                    text: i18n.tr('Distance: %1, Bearing: %2').arg(
                        (map.currentPositionShow && map.targetRect.length > 0 && map.targetRect[0] != 0 && map.targetRect[1] != 0)
                        ? G.formatDistance(G.getDistanceTo(map.currentPositionLat, map.currentPositionLon, (map.targetRect[1] + map.targetRect[3]) / 2, (map.targetRect[0] + map.targetRect[2]) / 2), {distanceUnit: 'km'})
                        : '-').arg(
                        (map.currentPositionShow && map.targetRect.length > 0 && map.targetRect[0] != 0 && map.targetRect[1] != 0)
                        ? G.formatBearing(G.getBearingTo(map.currentPositionLat, map.currentPositionLon, (map.targetRect[1] + map.targetRect[3]) / 2, (map.targetRect[0] + map.targetRect[2]) / 2) )
                        : '-')
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }



                Button {
                    text: i18n.tr('Add to log')
                    enabled: (targetEntry.text !== '') && (map.currentPositionShow)
                    onClicked: {
                        var parsed = LogEntry.parse(targetEntry.text)
                        delete parsed.current
                        var record = {
                            qsoDateTime: new Date(),
                            myGridSquare: gpsLocator.gpsLocatorValue,
                            myAltitude: isNaN(positionSource.position.coordinate.altitude) ? '' : positionSource.position.coordinate.altitude
                        }
                        record = Object.assign(record, parsed)
                        console.log("Open AddToLogPage: " + JSON.stringify(record, 0, 2));
                        pageStack.push(Qt.resolvedUrl('AddToLogPage.qml'), record);
                    }
                    anchors {
                        left: parent.left
                        leftMargin: units.gu(2)
                        right: parent.right
                        rightMargin: units.gu(2)
                    }
                }
            }

            PinchMap {
                id: map
                anchors {
                    top: infoColumn.bottom
                    bottom: parent.bottom
                    left: parent.left
                    right: parent.right
                }
                clip: true
                url: "https://%(s)d.tile.openstreetmap.org/%(zoom)d/%(x)d/%(y)d.png"
                url_subdomains: ['a', 'b', 'c']
                maxZoomLevel: 19
                attribution: "data &copy; <a href=\"http://openstreetmap.org\">OpenStreetMap</a> contributors, " + "<a href=\"http://creativecommons.org/licenses/by-sa/2.0/\">CC-BY-SA</a>, " + "Imagery © <a href=\"http://mapbox.com\">Mapbox</a>"
            }
        }
    }

    PositionSource {
        id: positionSource
        updateInterval: 5000
        active: true

        onPositionChanged: {

            var coord = positionSource.position.coordinate;
            console.log("Valid: " + valid + " Coordinate:", coord.longitude, coord.latitude);
            map.currentPositionShow = valid && !isNaN(coord.latitude);
            if (map.currentPositionShow) {
                map.currentPositionLat = coord.latitude;
                map.currentPositionLon = coord.longitude;
            }
        }
    }
}
