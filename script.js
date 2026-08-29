"use strict";

document.addEventListener("DOMContentLoaded", function () {

    /* =====================================================
       ELEMENTS
    ===================================================== */

    const cosmeticBox = document.getElementById("cosmetic");
    const oba1Box = document.getElementById("oba1");
    const oba2Box = document.getElementById("oba2");

    const resultBox = document.getElementById("result");
    const qtyTableBox = document.getElementById("qtyTable");
    const statusBox = document.getElementById("status");

    const generateButton =
        document.getElementById("generateButton");

    const copyButton =
        document.getElementById("copyButton");

    const clearButton =
        document.getElementById("clearButton");

    const copyCosmeticButton =
        document.getElementById("copyCosmeticButton");

    const copyOBA1Button =
        document.getElementById("copyOBA1Button");

    const copyOBA2Button =
        document.getElementById("copyOBA2Button");


    /* =====================================================
       STORED SUMMARY
    ===================================================== */

    let latestHTML = "";
    let latestText = "";


    /* =====================================================
       REQUIRED ELEMENT CHECK
    ===================================================== */

    if (!cosmeticBox || !oba1Box || !oba2Box) {
        console.error("Input text boxes not found");
        return;
    }

    if (!resultBox || !statusBox) {
        console.error("Result/status element not found");
        return;
    }


    /* =====================================================
       CLEAN TEXT
    ===================================================== */

    function cleanText(value) {

        if (value === undefined || value === null) {
            return "";
        }

        return String(value)
            .replace(/\r/g, "")
            .replace(/\u00A0/g, " ")
            .replace(/[ \t]+/g, " ")
            .trim();
    }


    /* =====================================================
       ESCAPE HTML
    ===================================================== */

    function escapeHTML(value) {

        return String(value)
            .replace(/[&<>"']/g, function (character) {

                const map = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                };

                return map[character];
            });
    }


    /* =====================================================
       REMOVE FINAL FULL STOP
    ===================================================== */

    function removeFinalStop(value) {

        let text = cleanText(value);

        while (text.endsWith(".")) {
            text = text.slice(0, -1).trim();
        }

        return text;
    }


    /* =====================================================
       NORMALIZE QUOTED MULTI-LINE DATA
    ===================================================== */

    function normalizeQuotedNewlines(text) {

        return text.replace(
            /"([^"]*)"/gs,
            function (match, content) {

                return (
                    '"' +
                    content
                        .replace(/\r?\n/g, " ")
                        .replace(/\s+/g, " ")
                        .trim() +
                    '"'
                );
            }
        );
    }


    /* =====================================================
       PARSE RAW DATA
    ===================================================== */

    function parseRawData(text, categoryName) {

        const rows = [];

        if (!text || !text.trim()) {
            return rows;
        }

        text = normalizeQuotedNewlines(text);

        const lines = text
            .replace(/\r/g, "")
            .split("\n");


        for (let i = 0; i < lines.length; i++) {

            let line = lines[i].trim();

            if (!line) {
                continue;
            }


            /* =================================================
               TAB SEPARATED DATA
            ================================================= */

            let columns = line
                .split("\t")
                .map(cleanText)
                .filter(function (value) {
                    return value !== "";
                });


            /* =================================================
               FALLBACK FOR MULTIPLE SPACES
            ================================================= */

            if (columns.length < 7) {

                columns = line
                    .split(/\s{2,}/)
                    .map(cleanText)
                    .filter(function (value) {
                        return value !== "";
                    });
            }


            if (columns.length < 7) {
                continue;
            }


            /* =================================================
               COMMON COLUMNS
            ================================================= */

            const date =
                cleanText(columns[0]);

            const shift =
                cleanText(columns[1]).toUpperCase();

            const floor =
                cleanText(columns[2]);

            const lineName =
                cleanText(columns[3]);

            const serialNumber =
                cleanText(columns[4]);


            let problem = "";
            let location = "";


            /* =================================================
               COSMETIC

               Date | Shift | Floor | Line | SN | J/A/B |
               Problem | Location

               J/A/B IS IGNORED
            ================================================= */

            if (categoryName === "COSMETIC") {

                if (columns.length < 8) {
                    continue;
                }

                problem =
                    cleanText(columns[6]);

                location =
                    cleanText(columns[7]);
            }


            /* =================================================
               OBA1 / OBA2

               Date | Shift | Floor | Line | SN |
               Problem | Location
            ================================================= */

            else {

                if (columns.length < 7) {
                    continue;
                }

                problem =
                    cleanText(
                        columns
                            .slice(5, columns.length - 1)
                            .join(" ")
                    );

                location =
                    cleanText(
                        columns[columns.length - 1]
                    );
            }


            /* =================================================
               VALIDATION
            ================================================= */

            if (
                !date ||
                !shift ||
                !floor ||
                !problem ||
                !location
            ) {
                continue;
            }


            if (
                shift !== "A" &&
                shift !== "B" &&
                shift !== "C"
            ) {
                continue;
            }


            problem =
                removeFinalStop(problem);

            location =
                removeFinalStop(location);


            rows.push({
                date: date,
                shift: shift,
                floor: floor,
                line: lineName,
                serialNumber: serialNumber,
                problem: problem,
                location: location
            });
        }


        return rows;
    }


    /* =====================================================
       ADD UNIQUE LOCATIONS
    ===================================================== */

    function addUniqueLocations(
        existingLocations,
        newLocation
    ) {

        let locations = [];

        if (existingLocations) {

            locations =
                existingLocations
                    .split(",")
                    .map(cleanText)
                    .filter(function (value) {
                        return value !== "";
                    });
        }


        if (newLocation) {

            const newLocations =
                newLocation
                    .split(",")
                    .map(cleanText)
                    .filter(function (value) {
                        return value !== "";
                    });


            for (
                let i = 0;
                i < newLocations.length;
                i++
            ) {

                if (
                    locations.indexOf(
                        newLocations[i]
                    ) === -1
                ) {

                    locations.push(
                        newLocations[i]
                    );
                }
            }
        }


        return locations.join(",");
    }


    /* =====================================================
       BUILD CATEGORY
    ===================================================== */

    function buildCategory(
        categoryName,
        rawData
    ) {

        const rows =
            parseRawData(
                rawData,
                categoryName
            );


        const floors = {};


        /* =================================================
           CREATE FLOOR / SHIFT / PROBLEM STRUCTURE
        ================================================= */

        for (let i = 0; i < rows.length; i++) {

            const row = rows[i];


            if (!floors[row.floor]) {

                floors[row.floor] = {
                    total: 0,
                    shifts: {
                        A: {},
                        B: {},
                        C: {}
                    }
                };
            }


            /* =============================================
               FAIL QUANTITY
            ============================================= */

            floors[row.floor].total++;


            const shiftData =
                floors[row.floor]
                    .shifts[row.shift];


            const problemKey =
                row.problem
                    .toLowerCase()
                    .replace(/\s+/g, " ")
                    .trim();


            if (!shiftData[problemKey]) {

                shiftData[problemKey] = {

                    problem:
                        row.problem,

                    count:
                        0,

                    locations:
                        ""

                };
            }


            shiftData[problemKey].count++;


            shiftData[problemKey].locations =
                addUniqueLocations(
                    shiftData[problemKey].locations,
                    row.location
                );
        }


        /* =================================================
           NO DATA
        ================================================= */

        if (
            Object.keys(floors).length === 0
        ) {

            return {
                html: "",
                text: "",
                floors: {}
            };
        }


        let html = "";
        let text = "";


        /* =================================================
           WEBSITE HEADING

           IMPORTANT:
           This is displayed on website only.
           It will NOT be copied to Excel.
        ================================================= */

        html +=
            '<div class="category">' +
            escapeHTML(categoryName) +
            '</div>';


        /* =================================================
           FX FAILURES
        ================================================= */

        html +=
            '<div class="fx-title">' +
            'FX Failures::' +
            '</div>';


        /*
         * IMPORTANT:
         *
         * Category heading is NOT added here.
         */

        text +=
            "FX Failures::\n";


        /* =================================================
           FIXED FLOOR ORDER

           1. A03-GF
           2. B01-1F
           3. B01-2F
        ================================================= */

        const requiredFloorOrder = [
            "A03-GF",
            "B01-1F",
            "B01-2F"
        ];


        /*
         * Add any unexpected floors after the
         * standard three floors.
         */

        const floorNames = [];


        for (
            let i = 0;
            i < requiredFloorOrder.length;
            i++
        ) {

            const floor =
                requiredFloorOrder[i];

            if (floors[floor]) {

                floorNames.push(floor);
            }
        }


        /* =================================================
           OTHER FLOORS IF PRESENT
        ================================================= */

        const otherFloors =
            Object.keys(floors)
                .filter(function (floor) {

                    return (
                        requiredFloorOrder.indexOf(floor) === -1
                    );

                })
                .sort();


        for (
            let i = 0;
            i < otherFloors.length;
            i++
        ) {

            floorNames.push(
                otherFloors[i]
            );
        }


        /* =================================================
           FLOOR LOOP
        ================================================= */

        for (
            let f = 0;
            f < floorNames.length;
            f++
        ) {

            const floor =
                floorNames[f];


            /* =================================================
               SPACE BEFORE FLOOR
            ================================================= */

            html +=
                '<div class="floor-space"></div>';

            text += "\n";


            /* =================================================
               FLOOR HEADING
            ================================================= */

            html +=
                '<div class="floor">' +
                escapeHTML(floor) +
                '</div>';


            text +=
                floor + "\n";


            /* =================================================
               SHIFT ORDER

               A → B → C
            ================================================= */

            const shifts = [
                "A",
                "B",
                "C"
            ];


            for (
                let s = 0;
                s < shifts.length;
                s++
            ) {

                const shift =
                    shifts[s];


                const groups =
                    floors[floor]
                        .shifts[shift];


                /* =================================================
                   SHIFT HEADING
                ================================================= */

                html +=
                    '<div class="shift">' +
                    shift +
                    ' Shift' +
                    '</div>';


                text +=
                    shift +
                    " Shift\n";


                /* =================================================
                   PROBLEM GROUPS
                ================================================= */

                const problemKeys =
                    Object.keys(groups);


                for (
                    let p = 0;
                    p < problemKeys.length;
                    p++
                ) {

                    const problemKey =
                        problemKeys[p];


                    const group =
                        groups[problemKey];


                    const problem =
                        removeFinalStop(
                            group.problem
                        );


                    const locations =
                        removeFinalStop(
                            group.locations
                        );


                    /* =============================================
                       HTML

                       Quantity = BLACK
                       Problem = BLUE
                       Location = BLACK
                    ============================================= */

                    html +=

                        '<div class="remark">' +

                        '<span class="count">' +

                        group.count +

                        'x </span>' +

                        '<span class="problem">' +

                        escapeHTML(problem) +

                        '</span>' +

                        '<span class="location">_' +

                        escapeHTML(locations) +

                        '</span>' +

                        '</div>';


                    /* =============================================
                       PLAIN TEXT

                       No final full stop
                    ============================================= */

                    text +=

                        group.count +
                        "x " +
                        problem +
                        "_" +
                        locations +
                        "\n";
                }
            }


            /* =================================================
               SPACE AFTER FLOOR

               No spaces between A/B/C shifts.
            ================================================= */

            html +=
                '<div class="floor-space"></div>';

        }


        return {
            html: html,
            text: text,
            floors: floors
        };
    }


    /* =====================================================
       FAIL QUANTITY TABLE
    ===================================================== */

    function addFailRows(
        tableRows,
        category,
        floors
    ) {

        /*
         * Same fixed floor order
         */

        const requiredFloorOrder = [
            "A03-GF",
            "B01-1F",
            "B01-2F"
        ];


        for (
            let i = 0;
            i < requiredFloorOrder.length;
            i++
        ) {

            const floor =
                requiredFloorOrder[i];


            if (floors[floor]) {

                tableRows.push({

                    category:
                        category,

                    floor:
                        floor,

                    failQty:
                        floors[floor].total

                });
            }
        }


        /*
         * Add unexpected floors after
         * the standard floors.
         */

        const otherFloors =
            Object.keys(floors)
                .filter(function (floor) {

                    return (
                        requiredFloorOrder.indexOf(floor) === -1
                    );

                })
                .sort();


        for (
            let i = 0;
            i < otherFloors.length;
            i++
        ) {

            const floor =
                otherFloors[i];


            tableRows.push({

                category:
                    category,

                floor:
                    floor,

                failQty:
                    floors[floor].total

            });
        }
    }


    /* =====================================================
       GENERATE SUMMARY
    ===================================================== */

    function generateSummary() {

        try {

            latestHTML = "";
            latestText = "";


            /* =================================================
               BUILD ALL THREE
            ================================================= */

            const cosmetic =
                buildCategory(
                    "COSMETIC",
                    cosmeticBox.value
                );


            const oba1 =
                buildCategory(
                    "OBA 1",
                    oba1Box.value
                );


            const oba2 =
                buildCategory(
                    "OBA 2",
                    oba2Box.value
                );


            /* =================================================
               WEBSITE RESULT

               Headings are shown here.
            ================================================= */

            latestHTML =
                cosmetic.html +
                oba1.html +
                oba2.html;


            /* =================================================
               EXCEL TEXT

               Headings are NOT included.
            ================================================= */

            const textParts = [];


            if (cosmetic.text.trim()) {

                textParts.push(
                    cosmetic.text.trim()
                );
            }


            if (oba1.text.trim()) {

                textParts.push(
                    oba1.text.trim()
                );
            }


            if (oba2.text.trim()) {

                textParts.push(
                    oba2.text.trim()
                );
            }


            latestText =
                textParts.join(
                    "\n\n"
                );


            /* =================================================
               DISPLAY
            ================================================= */

            if (!latestHTML) {

                resultBox.innerHTML =
                    '<div class="empty">' +
                    'No valid data found' +
                    '</div>';

                statusBox.textContent =
                    "No valid data found";

                return;
            }


            resultBox.innerHTML =
                latestHTML;


            /* =================================================
               FAIL QUANTITY TABLE
            ================================================= */

            if (qtyTableBox) {

                const tableRows = [];


                addFailRows(
                    tableRows,
                    "COSMETIC",
                    cosmetic.floors
                );


                addFailRows(
                    tableRows,
                    "OBA 1",
                    oba1.floors
                );


                addFailRows(
                    tableRows,
                    "OBA 2",
                    oba2.floors
                );


                let tableHTML = "";


                if (tableRows.length > 0) {

                    tableHTML =
                        '<table>' +

                        '<thead>' +

                        '<tr>' +

                        '<th>Category</th>' +

                        '<th>Floor</th>' +

                        '<th>Fail Qty</th>' +

                        '</tr>' +

                        '</thead>' +

                        '<tbody>';


                    for (
                        let i = 0;
                        i < tableRows.length;
                        i++
                    ) {

                        const row =
                            tableRows[i];


                        tableHTML +=

                            '<tr>' +

                            '<td>' +
                            escapeHTML(
                                row.category
                            ) +
                            '</td>' +

                            '<td>' +
                            escapeHTML(
                                row.floor
                            ) +
                            '</td>' +

                            '<td>' +
                            row.failQty +
                            '</td>' +

                            '</tr>';
                    }


                    tableHTML +=
                        '</tbody></table>';
                }


                qtyTableBox.innerHTML =
                    tableHTML;
            }


            /* =================================================
               SUCCESS
            ================================================= */

            statusBox.textContent =
                "Summary generated successfully";

        }

        catch (error) {

            console.error(
                "Generate Summary Error:",
                error
            );


            statusBox.textContent =
                "Error while generating summary";


            resultBox.innerHTML =
                '<div style="color:red;">' +
                'Error while generating summary. Check the browser console.' +
                '</div>';
        }
    }


    /* =====================================================
       COPY TEXT BOX
    ===================================================== */

    async function copyTextBox(
        textbox,
        button
    ) {

        if (!textbox) {
            return;
        }


        const text =
            textbox.value || "";


        if (!text.trim()) {

            statusBox.textContent =
                "Nothing to copy";

            return;
        }


        try {

            await navigator.clipboard.writeText(
                text
            );


            if (button) {

                const originalText =
                    button.textContent;


                button.textContent =
                    "Copied";


                setTimeout(
                    function () {

                        button.textContent =
                            originalText;

                    },
                    1500
                );
            }


            statusBox.textContent =
                "Data copied successfully";

        }

        catch (error) {

            console.error(
                "Copy Error:",
                error
            );


            statusBox.textContent =
                "Copy failed";
        }
    }


    /* =====================================================
       COPY GENERATED SUMMARY FOR EXCEL
    ===================================================== */

    async function copyForExcel() {

        /*
         * Generate automatically if no summary exists.
         */

        if (!latestText) {

            generateSummary();
        }


        if (!latestText) {
            return;
        }


        /*
         * Remove the website category headings
         *
         * COSMETIC
         * OBA 1
         * OBA 2
         *
         * from HTML before copying.
         */

        let excelHTML =
            latestHTML;


        excelHTML =
            excelHTML.replace(
                /<div class="category">[\s\S]*?<\/div>/gi,
                ""
            );


        /*
         * Also remove category headings if
         * they have accidentally been rendered
         * with whitespace.
         */

        excelHTML =
            excelHTML.replace(
                /<div[^>]*class=["']category["'][^>]*>[\s\S]*?<\/div>/gi,
                ""
            );


        const htmlData =

            '<html>' +

            '<head>' +

            '<meta charset="UTF-8">' +

            '</head>' +

            '<body>' +

            excelHTML +

            '</body>' +

            '</html>';


        try {

            /*
             * Modern Chrome / Edge clipboard
             */

            if (
                navigator.clipboard &&
                window.ClipboardItem
            ) {

                const clipboardItem =
                    new ClipboardItem({

                        "text/html":
                            new Blob(
                                [htmlData],
                                {
                                    type:
                                        "text/html"
                                }
                            ),

                        "text/plain":
                            new Blob(
                                [latestText],
                                {
                                    type:
                                        "text/plain"
                                }
                            )
                    });


                await navigator.clipboard.write([
                    clipboardItem
                ]);


                statusBox.textContent =
                    "Copied. Paste directly into Excel";

                return;
            }


            /*
             * Fallback
             */

            const temporary =
                document.createElement(
                    "div"
                );


            temporary.contentEditable =
                "true";


            temporary.innerHTML =
                excelHTML;


            temporary.style.position =
                "fixed";


            temporary.style.left =
                "-10000px";


            temporary.style.top =
                "0";


            document.body.appendChild(
                temporary
            );


            const range =
                document.createRange();


            range.selectNodeContents(
                temporary
            );


            const selection =
                window.getSelection();


            selection.removeAllRanges();


            selection.addRange(
                range
            );


            document.execCommand(
                "copy"
            );


            selection.removeAllRanges();


            temporary.remove();


            statusBox.textContent =
                "Copied. Paste directly into Excel";

        }

        catch (error) {

            console.error(
                "Copy Excel Error:",
                error
            );


            statusBox.textContent =
                "Copy failed. Please try again";
        }
    }


    /* =====================================================
       CLEAR ALL
    ===================================================== */

    function clearAll() {

        cosmeticBox.value = "";
        oba1Box.value = "";
        oba2Box.value = "";


        latestHTML = "";
        latestText = "";


        resultBox.innerHTML =
            '<div class="empty">' +
            'Generated summary will appear here' +
            '</div>';


        if (qtyTableBox) {

            qtyTableBox.innerHTML =
                "";
        }


        statusBox.textContent =
            "";
    }


    /* =====================================================
       BUTTON EVENTS
    ===================================================== */

    if (generateButton) {

        generateButton.addEventListener(
            "click",
            generateSummary
        );
    }


    if (copyButton) {

        copyButton.addEventListener(
            "click",
            copyForExcel
        );
    }


    if (clearButton) {

        clearButton.addEventListener(
            "click",
            clearAll
        );
    }


    /* =====================================================
       COSMETIC COPY
    ===================================================== */

    if (copyCosmeticButton) {

        copyCosmeticButton.addEventListener(
            "click",
            function () {

                copyTextBox(
                    cosmeticBox,
                    copyCosmeticButton
                );
            }
        );
    }


    /* =====================================================
       OBA1 COPY
    ===================================================== */

    if (copyOBA1Button) {

        copyOBA1Button.addEventListener(
            "click",
            function () {

                copyTextBox(
                    oba1Box,
                    copyOBA1Button
                );
            }
        );
    }


    /* =====================================================
       OBA2 COPY
    ===================================================== */

    if (copyOBA2Button) {

        copyOBA2Button.addEventListener(
            "click",
            function () {

                copyTextBox(
                    oba2Box,
                    copyOBA2Button
                );
            }
        );
    }


    /* =====================================================
       CTRL + ENTER = GENERATE
    ===================================================== */

    document.addEventListener(
        "keydown",
        function (event) {

            if (
                event.ctrlKey &&
                event.key === "Enter"
            ) {

                generateSummary();
            }
        }
    );


    /* =====================================================
       READY
    ===================================================== */

    console.log(
        "MIL Summary Generator loaded successfully"
    );

});