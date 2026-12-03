const {Readable} = require('stream');
const JSZip = require('jszip');

const ExcelJS = verquire('exceljs');

const DEFAULT_FONT = {family: 2, size: 12, name: 'Malgun Gothic'};

async function createBufferWithDefaultFont() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Sheet1');
  worksheet.getCell('A1').value = 'default';
  worksheet.getCell('A2').value = 'default';
  const zip = await JSZip.loadAsync(await workbook.xlsx.writeBuffer());
  const styles = await zip.file('xl/styles.xml').async('string');
  zip.file(
    'xl/styles.xml',
    styles.replace(
      /<font>.*?<\/font>/,
      '<font><family val="2"/><sz val="12"/><name val="Malgun Gothic"/></font>'
    )
  );
  return zip.generateAsync({type: 'nodebuffer'});
}

async function readColumnA(buffer) {
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(
    Readable.from([buffer]),
    {styles: 'cache'}
  );
  const cells = [];
  for await (const worksheet of reader) {
    for await (const row of worksheet) {
      cells.push(row.getCell(1));
    }
  }
  return cells;
}

describe('Workbook', () => {
  describe('Cell without a style index (ECMA-376 Part 1 §18.3.1.4, c@s default 0)', () => {
    it('takes the font of cellXfs[0] when loaded', async () => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await createBufferWithDefaultFont());

      expect(workbook.getWorksheet('Sheet1').getCell('A1').font).to.deep.equal(
        DEFAULT_FONT
      );
    });

    it('takes the font of cellXfs[0] when read with the streaming reader', async () => {
      const cells = await readColumnA(await createBufferWithDefaultFont());

      expect(cells.map(cell => cell.font)).to.deep.equal([
        DEFAULT_FONT,
        DEFAULT_FONT,
      ]);
    });

    it('gives each cell its own style', async () => {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await createBufferWithDefaultFont());
      const worksheet = workbook.getWorksheet('Sheet1');
      worksheet.getCell('A1').numFmt = '0.00%';

      expect(worksheet.getCell('A2').numFmt).to.be.undefined();
    });

    it('gives each cell its own style with the streaming reader', async () => {
      const [a1, a2] = await readColumnA(await createBufferWithDefaultFont());
      a1.numFmt = '0.00%';

      expect(a2.numFmt).to.be.undefined();
    });
  });

  describe('Decimal font size (ECMA-376 Part 1 §18.4.11, sz is a double)', () => {
    it('keeps the size of rich text runs with the streaming reader', async () => {
      const workbook = new ExcelJS.Workbook();
      workbook.addWorksheet('Sheet1').getCell('A1').value = {
        richText: [{text: 'run', font: {size: 10.5}}],
      };
      const [cell] = await readColumnA(await workbook.xlsx.writeBuffer());

      expect(cell.value.richText[0].font.size).to.equal(10.5);
    });
  });
});
