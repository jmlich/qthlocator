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
import Lomiri.Content 1.3
import "logexport.js" as LogExport
import com.github.jmlich.qthlocator 1.0

// Export of the contacts of one date: the header values and the contact list for the diary form of cbpmr.cz,
// and ADIF files (ADI text and ADX XML) to share.
Page {
    id: exportPage

    property var records: []
    property var dates: []
    property string selectedKey: dateSelector.selectedIndex < dates.length ? dates[dateSelector.selectedIndex].key : ""
    property var selected: LogExport.select(records, selectedKey)
    property var cbpmrHeader: LogExport.cbpmrHeader(selected)
    property string cbpmrText: LogExport.cbpmrText(selected)
    property string status: ""
    property string filePath: ""

    function copy(text) {
        Clipboard.push(text)
        status = i18n.tr("Copied: %1").arg(text.length > 40 ? text.substring(0, 40) + "…" : text)
    }

    function headerLine(title, value) {
        return value !== "" ? title + ": " + value : ""
    }

    // writes the file to the app data folder and opens the share page
    function share(extension, text) {
        var fileName = "qthlocator-" + (selectedKey !== "" ? selectedKey : "all") + "." + extension
        filePath = QthLocatorConfig.writeExportFile(fileName, text)
        if (filePath === "") {
            status = i18n.tr("Cannot save %1").arg(fileName)
            return
        }
        status = i18n.tr("Saved to %1").arg(filePath)
        pageStack.push(sharePage)
    }

    Component.onCompleted: {
        var list = []
        for (var i = 0; i < logModel.count; i++) {
            list.push(JSON.parse(JSON.stringify(logModel.get(i))))
        }
        records = list
        dates = LogExport.dates(list)
    }

    header: PageHeader {
        id: pageHeader
        title: i18n.tr('Export')
    }

    Flickable {
        anchors {
            top: pageHeader.bottom
            bottom: parent.bottom
            left: parent.left
            right: parent.right
        }
        contentHeight: content.height + units.gu(2)
        clip: true

        Column {
            id: content
            y: units.gu(1)
            width: parent.width
            spacing: units.gu(1)

            OptionSelector {
                id: dateSelector
                text: i18n.tr("Contacts")
                model: {
                    var labels = []
                    for (var i = 0; i < exportPage.dates.length; i++) {
                        var parts = exportPage.dates[i].key.split("-")
                        var date = new Date(parts[0], parts[1] - 1, parts[2])
                        labels.push("%1 (%2)".arg(date.toLocaleDateString(Qt.locale(), Locale.ShortFormat))
                                    .arg(exportPage.dates[i].count))
                    }
                    labels.push(i18n.tr("All contacts (%1)").arg(exportPage.records.length))
                    return labels
                }
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: i18n.tr("Diary form on cbpmr.cz")
                font.bold: true
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: i18n.tr("Fill the top of the form with these values. Then copy the contacts and paste them into the contact list of the form.")
                textSize: Label.Small
                wrapMode: Text.Wrap
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            // the values of the form above the contact list
            Label {
                text: [
                    exportPage.headerLine(i18n.tr("Your call sign"), exportPage.cbpmrHeader.callSign),
                    exportPage.headerLine(i18n.tr("Your station type"), exportPage.cbpmrHeader.type),
                    exportPage.headerLine(i18n.tr("Your place"), exportPage.cbpmrHeader.place),
                    exportPage.headerLine(i18n.tr("Your altitude"), exportPage.cbpmrHeader.altitude),
                    exportPage.headerLine(i18n.tr("Your locator"), exportPage.cbpmrHeader.locator),
                    exportPage.headerLine(i18n.tr("Start date"), exportPage.cbpmrHeader.date),
                    exportPage.headerLine(i18n.tr("Start time"), exportPage.cbpmrHeader.time),
                    exportPage.headerLine(i18n.tr("Band"), exportPage.cbpmrHeader.band)
                ].filter(function(line) { return line !== "" }).join("\n")
                wrapMode: Text.Wrap
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: i18n.tr("Contacts, one per line")
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            TextArea {
                text: exportPage.cbpmrText
                readOnly: true
                autoSize: true
                maximumLineCount: 0
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Button {
                text: i18n.tr("Copy contacts")
                enabled: exportPage.cbpmrText !== ""
                color: theme.palette.normal.positive
                onClicked: exportPage.copy(exportPage.cbpmrText)
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Button {
                text: i18n.tr("Open the cbpmr.cz form")
                onClicked: Qt.openUrlExternally("https://www.cbpmr.cz/denik.php")
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: i18n.tr("Files for logging programs")
                font.bold: true
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: i18n.tr("ADIF text has no accents (Kuřim becomes Kurim). ADX is ADIF in XML and keeps them.")
                textSize: Label.Small
                wrapMode: Text.Wrap
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Button {
                text: i18n.tr("Share ADIF file (.adi)")
                enabled: exportPage.selected.length > 0
                onClicked: exportPage.share("adi", LogExport.adi(exportPage.selected, new Date()))
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Button {
                text: i18n.tr("Share ADX file (.adx)")
                enabled: exportPage.selected.length > 0
                onClicked: exportPage.share("adx", LogExport.adx(exportPage.selected, new Date()))
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }

            Label {
                text: exportPage.status
                visible: text !== ""
                wrapMode: Text.Wrap
                textSize: Label.Small
                anchors {
                    left: parent.left
                    leftMargin: units.gu(2)
                    right: parent.right
                    rightMargin: units.gu(2)
                }
            }
        }
    }

    Component {
        id: sharePage

        Page {
            header: PageHeader {
                id: shareHeader
                title: i18n.tr("Share file")
            }

            ContentPeerPicker {
                anchors {
                    top: shareHeader.bottom
                    bottom: parent.bottom
                    left: parent.left
                    right: parent.right
                }
                showTitle: false
                handler: ContentHandler.Destination
                contentType: ContentType.Documents

                onPeerSelected: {
                    var transfer = peer.request()
                    transfer.items = [ contentItem.createObject(exportPage, { url: "file://" + exportPage.filePath }) ]
                    transfer.state = ContentTransfer.Charged
                    pageStack.pop()
                }
                onCancelPressed: pageStack.pop()
            }
        }
    }

    Component {
        id: contentItem
        ContentItem {}
    }
}
