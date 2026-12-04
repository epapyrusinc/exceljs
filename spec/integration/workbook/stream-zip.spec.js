const fs = require('fs');
const {Writable} = require('stream');
const JSZip = require('jszip');

const ExcelJS = verquire('exceljs');

const FILE_NAME = './spec/out/stream-zip.xlsx';
const ROW_COUNT = 2000;

describe('WorkbookReader', () => {
  describe('with worksheets stored before xl/sharedStrings.xml', () => {
    before(async () => {
      const writer = new ExcelJS.stream.xlsx.WorkbookWriter({
        filename: FILE_NAME,
        useSharedStrings: true,
      });
      const sheet = writer.addWorksheet('data');
      for (let i = 1; i <= ROW_COUNT; i++) {
        sheet.addRow([i, `text ${i}`]).commit();
      }
      await writer.commit();

      const names = Object.keys(
        (await JSZip.loadAsync(fs.readFileSync(FILE_NAME))).files
      );
      expect(names.indexOf('xl/worksheets/sheet1.xml')).to.be.below(
        names.indexOf('xl/sharedStrings.xml')
      );
    });

    [
      ['a file path', () => FILE_NAME],
      ['a stream', () => fs.createReadStream(FILE_NAME)],
    ].forEach(([title, getInput]) => {
      it(`reads every row from ${title}`, async () => {
        const reader = new ExcelJS.stream.xlsx.WorkbookReader(getInput(), {
          sharedStrings: 'cache',
        });
        const rows = [];
        for await (const worksheet of reader) {
          for await (const row of worksheet) {
            rows.push(row.values.slice(1));
          }
        }

        expect(rows).to.deep.equal(
          Array.from({length: ROW_COUNT}, (_, i) => [i + 1, `text ${i + 1}`])
        );
      });
    });
  });

  it('emits hyperlinks that a listener reads', async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('links').getCell('A1').value = {
      text: 'example',
      hyperlink: 'http://example.com',
    };
    await workbook.xlsx.writeFile(FILE_NAME);

    const reader = new ExcelJS.stream.xlsx.WorkbookReader(FILE_NAME, {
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

describe('WorkbookWriter', () => {
  it('rejects commit when an image file is missing', async () => {
    const writer = new ExcelJS.stream.xlsx.WorkbookWriter({
      filename: FILE_NAME,
    });
    writer.addImage({
      filename: './spec/integration/data/missing.png',
      extension: 'png',
    });
    writer.addWorksheet('data').addRow([1]).commit();

    const error = await writer.commit().catch(e => e);

    expect(error).to.have.property('code', 'ENOENT');
  });

  it('rejects commit without an unhandled rejection when the output fails', async () => {
    const output = new Writable({
      write(chunk, encoding, callback) {
        // xl/workbook.xml is the last entry appended before finalize
        callback(
          chunk.includes('xl/workbook.xml') ? new Error('output closed') : null
        );
      },
    });
    const writer = new ExcelJS.stream.xlsx.WorkbookWriter({stream: output});
    writer.addWorksheet('data').addRow([1]).commit();
    const unhandled = [];
    const onUnhandled = reason => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    const error = await writer.commit().catch(e => e);
    await new Promise(resolve => setImmediate(resolve));
    process.off('unhandledRejection', onUnhandled);

    expect(error).to.have.property('message', 'output closed');
    expect(unhandled).to.be.empty();
  });
});
