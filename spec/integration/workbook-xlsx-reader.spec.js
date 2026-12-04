const fs = require('fs');
const JSZip = require('jszip');

const testutils = require('../utils/index');

const ExcelJS = verquire('exceljs');

const TEST_FILE_NAME = './spec/out/wb.test.xlsx';

describe('WorkbookReader', () => {
  describe('Serialise', () => {
    it('xlsx file', function() {
      this.timeout(10000);
      const wb = testutils.createTestBook(new ExcelJS.Workbook(), 'xlsx');

      return wb.xlsx
        .writeFile(TEST_FILE_NAME)
        .then(() => testutils.checkTestBookReader(TEST_FILE_NAME));
    });
  });

  describe('#readFile', () => {
    describe('Row limit', () => {
      it('should bail out if the file contains more rows than the limit', () => {
        const workbook = new ExcelJS.Workbook();
        // The Fibonacci sheet has 19 rows
        return workbook.xlsx
          .readFile('./spec/integration/data/fibonacci.xlsx', {maxRows: 10})
          .then(
            () => {
              throw new Error('Promise unexpectedly fulfilled');
            },
            err => {
              expect(err.message).to.equal('Max row count (10) exceeded');
            }
          );
      });

      it('should fail fast on a huge file', function() {
        this.timeout(5000);
        const workbook = new ExcelJS.Workbook();
        return workbook.xlsx
          .readFile('./spec/integration/data/huge.xlsx', {maxRows: 100})
          .then(
            () => {
              throw new Error('Promise unexpectedly fulfilled');
            },
            err => {
              expect(err.message).to.equal('Max row count (100) exceeded');
            }
          );
      });

      it('should parse fine if the limit is not exceeded', () => {
        const workbook = new ExcelJS.Workbook();
        return workbook.xlsx.readFile(
          './spec/integration/data/fibonacci.xlsx',
          {maxRows: 20}
        );
      });
    });

    describe('Column limit', () => {
      it('should bail out if the file contains more cells than the limit', () => {
        const workbook = new ExcelJS.Workbook();
        // The many-columns sheet has 20 columns in row 2
        return workbook.xlsx
          .readFile('./spec/integration/data/many-columns.xlsx', {
            maxCols: 15,
          })
          .then(
            () => {
              throw new Error('Promise unexpectedly fulfilled');
            },
            err => {
              expect(err.message).to.equal('Max column count (15) exceeded');
            }
          );
      });

      it('should fail fast on a huge file', function() {
        this.timeout(5000);
        const workbook = new ExcelJS.Workbook();
        return workbook.xlsx
          .readFile('./spec/integration/data/huge.xlsx', {maxCols: 10})
          .then(
            () => {
              throw new Error('Promise unexpectedly fulfilled');
            },
            err => {
              expect(err.message).to.equal('Max column count (10) exceeded');
            }
          );
      });

      it('should parse fine if the limit is not exceeded', () => {
        const workbook = new ExcelJS.Workbook();
        return workbook.xlsx.readFile(
          './spec/integration/data/many-columns.xlsx',
          {maxCols: 40}
        );
      });
    });
  });

  describe('#read', () => {
    describe('Row limit', () => {
      it('should bail out if the file contains more rows than the limit', () => {
        const workbook = new ExcelJS.Workbook();
        // The Fibonacci sheet has 19 rows
        return workbook.xlsx
          .read(fs.createReadStream('./spec/integration/data/fibonacci.xlsx'), {
            maxRows: 10,
          })
          .then(
            () => {
              throw new Error('Promise unexpectedly fulfilled');
            },
            err => {
              expect(err.message).to.equal('Max row count (10) exceeded');
            }
          );
      });

      it('should parse fine if the limit is not exceeded', () => {
        const workbook = new ExcelJS.Workbook();
        return workbook.xlsx.read(
          fs.createReadStream('./spec/integration/data/fibonacci.xlsx'),
          {maxRows: 20}
        );
      });
    });
  });

  describe('edit styles in existing file', () => {
    beforeEach(function() {
      this.wb = new ExcelJS.Workbook();
      return this.wb.xlsx.readFile(
        './spec/integration/data/test-row-styles.xlsx'
      );
    });

    it('edit styles of single row instead of all', function() {
      const ws = this.wb.getWorksheet(1);

      ws.eachRow((row, rowNo) => {
        if (rowNo % 5 === 0) {
          row.font = {color: {argb: '00ff00'}};
        }
      });

      expect(ws.getRow(3).font.color.argb).to.be.equal(
        ws.getRow(6).font.color.argb
      );
      expect(ws.getRow(6).font.color.argb).to.be.equal(
        ws.getRow(9).font.color.argb
      );
      expect(ws.getRow(9).font.color.argb).to.be.equal(
        ws.getRow(12).font.color.argb
      );
      expect(ws.getRow(12).font.color.argb).not.to.be.equal(
        ws.getRow(15).font.color.argb
      );
      expect(ws.getRow(15).font.color.argb).not.to.be.equal(
        ws.getRow(18).font.color.argb
      );
      expect(ws.getRow(15).font.color.argb).to.be.equal(
        ws.getRow(10).font.color.argb
      );
      expect(ws.getRow(10).font.color.argb).to.be.equal(
        ws.getRow(5).font.color.argb
      );
    });
  });

  describe('loaded column style ids', () => {
    it('exposes raw column styleId alongside hydrated column.style', async () => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(
        './spec/integration/data/test-issue-877.xlsx'
      );

      const worksheet = workbook.getWorksheet();
      const column = worksheet.getColumn(1);

      expect(column.styleId).to.equal(2);
      expect(column.style).to.deep.equal({
        font: {
          size: 10,
          name: 'Arial',
          family: 2,
        },
        border: {},
        fill: {
          type: 'pattern',
          pattern: 'none',
        },
      });
    });
  });

  describe('with a spreadsheet that contains formulas', () => {
    before(function() {
      const testContext = this;
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx
        .read(fs.createReadStream('./spec/integration/data/formulas.xlsx'))
        .then(() => {
          testContext.worksheet = workbook.getWorksheet();
        });
    });

    describe('with a cell that contains a regular formula', () => {
      beforeEach(function() {
        this.cell = this.worksheet.getCell('A2');
      });

      it('should be classified as a formula cell', function() {
        expect(this.cell.type).to.equal(ExcelJS.ValueType.Formula);
      });

      it('should have text corresponding to the evaluated formula result', function() {
        expect(this.cell.text).to.equal('someone@example.com');
      });

      it('should have the formula source', function() {
        expect(this.cell.model.formula).to.equal(
          '_xlfn.CONCAT("someone","@example.com")'
        );
      });
    });

    describe('with a cell that contains a hyperlinked formula', () => {
      beforeEach(function() {
        this.cell = this.worksheet.getCell('A1');
      });

      it('should be classified as a formula cell', function() {
        expect(this.cell.type).to.equal(ExcelJS.ValueType.Hyperlink);
      });

      it('should have text corresponding to the evaluated formula result', function() {
        expect(this.cell.value.text).to.equal('someone@example.com');
      });

      it('should have the formula source', function() {
        expect(this.cell.model.formula).to.equal(
          '_xlfn.CONCAT("someone","@example.com")'
        );
      });

      it('should contain the linked url', function() {
        expect(this.cell.value.hyperlink).to.equal(
          'mailto:someone@example.com'
        );
        expect(this.cell.hyperlink).to.equal('mailto:someone@example.com');
      });
    });
  });

  describe('with a spreadsheet that contains a shared string with an escaped underscore', () => {
    before(function() {
      const testContext = this;
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx
        .read(
          fs.createReadStream(
            './spec/integration/data/shared_string_with_escape.xlsx'
          )
        )
        .then(() => {
          testContext.worksheet = workbook.getWorksheet();
        });
    });

    it('should decode the underscore', function() {
      const cell = this.worksheet.getCell('A1');
      expect(cell.value).to.equal('_x000D_');
    });
  });

  describe('with a spreadsheet that has an XML parse error in a worksheet', () => {
    let unhandledRejection;
    function unhandledRejectionHandler(err) {
      unhandledRejection = err;
    }
    beforeEach(() => {
      process.on('unhandledRejection', unhandledRejectionHandler);
    });
    afterEach(() => {
      process.removeListener('unhandledRejection', unhandledRejectionHandler);
    });

    it('should reject the promise with the sax error', () => {
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx
        .readFile('./spec/integration/data/invalid-xml.xlsx')
        .then(
          () => {
            throw new Error('Promise unexpectedly fulfilled');
          },
          err => {
            expect(err.message).to.equal(
              '3:1: text data outside of root node.'
            );
            // Wait a tick before checking for an unhandled rejection
            return new Promise(setImmediate);
          }
        )
        .then(() => {
          expect(unhandledRejection).to.be.undefined();
        });
    });
  });

  describe('with a spreadsheet that is missing some files in the zip container', () => {
    it('should not break', () => {
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx.readFile(
        './spec/integration/data/missing-bits.xlsx'
      );
    });
  });

  describe('with a spreadsheet that contains images', () => {
    before(function() {
      const testContext = this;
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx
        .read(fs.createReadStream('./spec/integration/data/images.xlsx'))
        .then(() => {
          testContext.worksheet = workbook.getWorksheet();
        });
    });

    describe('with image`s tl anchor', () => {
      it('Should integer part of col equals nativeCol', function() {
        this.worksheet.getImages().forEach(image => {
          expect(Math.floor(image.range.tl.col)).to.equal(
            image.range.tl.nativeCol
          );
        });
      });
      it('Should integer part of row equals nativeRow', function() {
        this.worksheet.getImages().forEach(image => {
          expect(Math.floor(image.range.tl.row)).to.equal(
            image.range.tl.nativeRow
          );
        });
      });
      it('Should anchor width equals to column width when custom', function() {
        const ws = this.worksheet;

        ws.getImages().forEach(image => {
          const col = ws.getColumn(image.range.tl.nativeCol + 1);

          if (col.isCustomWidth) {
            expect(image.range.tl.colWidth).to.equal(
              Math.floor(col.width * 10000)
            );
          } else {
            expect(image.range.tl.colWidth).to.equal(640000);
          }
        });
      });
      it('Should anchor height equals to row height', function() {
        const ws = this.worksheet;

        ws.getImages().forEach(image => {
          const row = ws.getRow(image.range.tl.nativeRow + 1);

          if (row.height) {
            expect(image.range.tl.rowHeight).to.equal(
              Math.floor(row.height * 10000)
            );
          } else {
            expect(image.range.tl.rowHeight).to.equal(180000);
          }
        });
      });
    });

    describe('with image`s br anchor', () => {
      it('Should integer part of col equals nativeCol', function() {
        this.worksheet.getImages().forEach(image => {
          expect(Math.floor(image.range.br.col)).to.equal(
            image.range.br.nativeCol
          );
        });
      });
      it('Should integer part of row equals nativeRow', function() {
        this.worksheet.getImages().forEach(image => {
          expect(Math.floor(image.range.br.row)).to.equal(
            image.range.br.nativeRow
          );
        });
      });
      it('Should anchor width equals to column width when custom', function() {
        const ws = this.worksheet;

        ws.getImages().forEach(image => {
          const col = ws.getColumn(image.range.br.nativeCol + 1);

          if (col.isCustomWidth) {
            expect(image.range.br.colWidth).to.equal(
              Math.floor(col.width * 10000)
            );
          } else {
            expect(image.range.br.colWidth).to.equal(640000);
          }
        });
      });
      it('Should anchor height equals to row height', function() {
        const ws = this.worksheet;

        ws.getImages().forEach(image => {
          const row = ws.getRow(image.range.br.nativeRow + 1);

          if (row.height) {
            expect(image.range.br.rowHeight).to.equal(
              Math.floor(row.height * 10000)
            );
          } else {
            expect(image.range.br.rowHeight).to.equal(180000);
          }
        });
      });
    });
  });
  describe('with a spreadsheet containing a defined name that kinda looks like it contains a range', () => {
    it('should not crash', () => {
      const workbook = new ExcelJS.Workbook();
      return workbook.xlsx.read(
        fs.createReadStream('./spec/integration/data/bogus-defined-name.xlsx')
      );
    });
  });
  it('reads worksheets stored before xl/sharedStrings.xml', async () => {
    // the worksheet has to outgrow the 16KB stream buffer for reading to hang
    const rowCount = 2000;
    const writer = new ExcelJS.stream.xlsx.WorkbookWriter({
      filename: TEST_FILE_NAME,
      useSharedStrings: true,
    });
    const sheet = writer.addWorksheet('data');
    for (let i = 1; i <= rowCount; i++) {
      sheet.addRow([i, `text ${i}`]).commit();
    }
    await writer.commit();
    const names = Object.keys(
      (await JSZip.loadAsync(fs.readFileSync(TEST_FILE_NAME))).files
    );
    expect(names.indexOf('xl/worksheets/sheet1.xml')).to.be.below(
      names.indexOf('xl/sharedStrings.xml')
    );

    const rows = [];
    for await (const worksheet of new ExcelJS.stream.xlsx.WorkbookReader(
      TEST_FILE_NAME
    )) {
      for await (const row of worksheet) {
        rows.push(row.values.slice(1));
      }
    }

    expect(rows).to.deep.equal(
      Array.from({length: rowCount}, (_, i) => [i + 1, `text ${i + 1}`])
    );
  });

  it('emits hyperlinks that a listener reads', async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('links').getCell('A1').value = {
      text: 'example',
      hyperlink: 'http://example.com',
    };
    await workbook.xlsx.writeFile(TEST_FILE_NAME);

    const reader = new ExcelJS.stream.xlsx.WorkbookReader(TEST_FILE_NAME, {
      hyperlinks: 'emit',
    });
    const targets = [];
    const reads = [];
    reader.on('hyperlinks', hyperlinkReader => {
      hyperlinkReader.on('hyperlink', hyperlink =>
        targets.push(hyperlink.target)
      );
      reads.push(hyperlinkReader.read());
    });
    await new Promise((resolve, reject) => {
      reader.on('finished', resolve);
      reader.on('error', reject);
      reader.read();
    });
    await Promise.all(reads);

    expect(targets).to.deep.equal(['http://example.com']);
  });
});
