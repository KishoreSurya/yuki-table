/* ==========================================================
   yukiTable.js
   Full Client-Side Table (Search + Sort + Pagination)
   ========================================================== */

var YukiTable = (function () {

    /* ---------- UTIL ---------- */
    function resolveField(row, field) {
        if (!row || !field) return "";
        var f = String(field).toLowerCase();
        for (var k in row) {
            if (k.toLowerCase() === f) return row[k] ?? "";
        }
        return "";
    }

    function normalize(v) {
        return String(v ?? "").toLowerCase();
    }

    /* ---------- TABLE ---------- */
    function Table(cfg) {
        this.tableId = cfg.tableId;
        this.columns = cfg.columns || [];
        this.pageSize = cfg.pageSize || 10;
        this.searchEnabled = cfg.search === true;

        this.data = [];
        this.filteredData = [];

        this.currentPage = 1;
        this.sortField = null;
        this.sortDir = 1;
        this.searchText = "";

        this.$table = $("#" + this.tableId);
        this.$thead = this.$table.find("thead");
        this.$tbody = this.$table.find("tbody");
        this.$pager = null;

        this.init();
    }

    /* ---------- INIT ---------- */
    Table.prototype.init = function () {
        this.buildHeader();
        this.buildSearch();
        this.buildPager();
        this.bindEvents();
    };

    /* ---------- HEADER ---------- */
    Table.prototype.buildHeader = function () {
        var self = this;

        this.$thead.find("th").each(function (index) {
            var col = self.columns[index];
            if (!col) return;

            if (col.sort === true && col.field) {
                $(this)
                    .addClass("sortable")
                    .attr("data-field", col.field);
            }
        });
    };

    /* ---------- SEARCH ---------- */
    Table.prototype.buildSearch = function () {
        if (!this.searchEnabled) return;

        if (this.$table.prev(".yuki-search").length === 0) {
            this.$table.before(`
                <input type="text"
                       class="form-control form-control-sm mb-2 yuki-search"
                       placeholder="Search..."
                />
            `);
        }
    };

    /* ---------- PAGER ---------- */
    Table.prototype.buildPager = function () {
        if ($("#" + this.tableId + "_pager").length) {
            this.$pager = $("#" + this.tableId + "_pager");
            return;
        }

        this.$table.after(`
            <div id="${this.tableId}_pager"
                 class="d-flex justify-content-between align-items-center mt-2 flex-wrap">

                <div class="d-flex align-items-center gap-2 page-left">
                    <span class="records-info"></span>
                    <select class="form-select form-select-sm" style="width:90px">
                        <option value="10">10</option>
                        <option value="20">20</option>
                        <option value="50">50</option>
                    </select>
                </div>

                <div class="d-flex align-items-center gap-1 page-right"></div>
            </div>
        `);

        this.$pager = $("#" + this.tableId + "_pager");
    };

    /* ---------- EVENTS ---------- */
    Table.prototype.bindEvents = function () {
        var self = this;

        // Search
        if (this.searchEnabled) {
            this.$table.prev(".yuki-search").on("input", function () {
                self.searchText = normalize(this.value);
                self.currentPage = 1;
                self.render();
            });
        }

        // Sorting
        this.$thead.on("click", "th.sortable", function () {
            var field = $(this).data("field");
            if (!field) return;

            var $th = $(this);

            // CASE 1: new column clicked
            if (self.sortField !== field) {
                self.sortField = field;
                self.sortDir = 1; // ASC
            }
            // CASE 2: ASC → DESC
            else if (self.sortDir === 1) {
                self.sortDir = -1;
            }
            // CASE 3: DESC → DEFAULT
            else {
                self.sortField = null;
                self.sortDir = 0;
            }

            // Clear all icons
            self.$thead.find("th")
                .removeClass("sort-asc sort-desc");

            // Apply icon only if sorted
            if (self.sortDir === 1) {
                $th.addClass("sort-asc");
            } else if (self.sortDir === -1) {
                $th.addClass("sort-desc");
            }

            self.currentPage = 1;
            self.render();
        });

        // Pagination
        this.$pager.on("click", "button[data-page]", function () {
            var page = parseInt($(this).data("page"), 10);
            if (!isNaN(page)) {
                self.currentPage = page;
                self.render();
            }
        });

        this.$pager.on("change", "select", function () {
            self.pageSize = parseInt(this.value, 10);
            self.currentPage = 1;
            self.render();
        });
    };

    /* ---------- DATA ---------- */
    Table.prototype.setData = function (data) {
        this.data = Array.isArray(data) ? data : [];
        this.currentPage = 1;
        this.render();
    };

    /* ---------- SEARCH ---------- */
    Table.prototype.applySearch = function () {
        if (!this.searchEnabled || !this.searchText) return [...this.data];

        return this.data.filter(row =>
            this.columns.some(c =>
                c.field &&
                normalize(resolveField(row, c.field))
                    .includes(this.searchText)
            )
        );
    };

    /* ---------- SORT ---------- */
    Table.prototype.applySort = function (rows) {
        if (!this.sortField || this.sortDir === 0) return rows;

        var f = this.sortField;
        var d = this.sortDir;

        return rows.sort((a, b) =>
            normalize(resolveField(a, f))
                .localeCompare(normalize(resolveField(b, f))) * d
        );
    };

    /* ---------- TOTAL PAGES ---------- */
    Table.prototype.totalPages = function () {
        return Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
    };

    /* ---------- RENDER ---------- */
    Table.prototype.render = function () {
        this.$tbody.empty();

        this.filteredData = this.applySort(this.applySearch());

        if (!this.filteredData.length) {
            this.$tbody.append(`
                <tr>
                    <td colspan="${this.columns.length}"
                        class="text-center text-muted">
                        No records found
                    </td>
                </tr>
            `);
            this.updatePager();
            return;
        }

        var startIdx = (this.currentPage - 1) * this.pageSize;
        var endIdx = Math.min(startIdx + this.pageSize, this.filteredData.length);
        var pageData = this.filteredData.slice(startIdx, endIdx);

        for (var r of pageData) {
            var tr = "<tr>";
            for (var c of this.columns) {

                var cellValue = c.render ? c.render(r) : resolveField(r, c.field);
                if (c.icon && c.field) { cellValue = `<span class="yuki-cell-icon">${c.icon}</span> ${cellValue}`;}
                //tr += `<td>${c.render ? c.render(r) : resolveField(r, c.field)}</td>`;
                tr += `<td>${cellValue}</td>`;
            }
            tr += "</tr>";
            this.$tbody.append(tr);
        }

        this.updatePager();
    };

    /* ---------- UPDATE PAGER ---------- */
    Table.prototype.updatePager = function () {
        var totalRows = this.filteredData.length;
        var totalPages = this.totalPages();
        var cp = this.currentPage;

        if (cp > totalPages) this.currentPage = totalPages;

        var start = totalRows ? ((cp - 1) * this.pageSize) + 1 : 0;
        var end = Math.min(cp * this.pageSize, totalRows);

        this.$pager.find(".records-info")
            .text(`Showing ${start} to ${end} of ${totalRows} records`);

        var $right = this.$pager.find(".page-right");
        $right.empty();

        function btn(label, page, disabled, active) {
            return `<button class="btn btn-sm
                    ${active ? "btn-primary" : "btn-outline-secondary"}"
                    ${disabled ? "disabled" : ""}
                    data-page="${page}">
                    ${label}
                </button>`;
        }

        $right.append(btn("<<", 1, cp === 1));
        $right.append(btn("<", cp - 1, cp === 1));

        for (var i = cp - 3; i <= cp + 2; i++) {
            if (i < 1 || i > totalPages) continue;
            $right.append(btn(i, i, false, i === cp));
        }

        $right.append(btn(">", cp + 1, cp === totalPages));
        $right.append(btn(">>", totalPages, cp === totalPages));
    };

    /* ---------- PUBLIC ---------- */
    return {
        create: function (cfg) {
            return new Table(cfg);
        }
    };

})();
