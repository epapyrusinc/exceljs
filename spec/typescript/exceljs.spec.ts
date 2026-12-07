import 'regenerator-runtime/runtime';

import { PassThrough } from 'stream';
import { expect } from 'chai';
import ExcelJS from '../../index';

describe('typescript', () => {
  it('can create and buffer xlsx', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('blort');
    ws.getCell('A1').value = 7;
    const buffer = await wb.xlsx.writeBuffer({
      useStyles: true,
      useSharedStrings: true,
    });

    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(buffer);
    const ws2 = wb2.getWorksheet('blort');
    expect(ws2.getCell('A1').value).to.equal(7);
  });
  it('can create and stream xlsx', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('blort');
    ws.getCell('A1').value = 7;

    const stream = new PassThrough();
    const wb2 = new ExcelJS.Workbook();
    await Promise.all([wb2.xlsx.read(stream), wb.xlsx.write(stream).then(() => stream.end())]);

    expect(wb2.getWorksheet('blort').getCell('A1').value).to.equal(7);
  });

  it('exposes loaded column style ids in typings', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('blort');
    ws.getColumn(1).numFmt = '0.00';

    const buffer = await wb.xlsx.writeBuffer({useStyles: true});

    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(buffer);
    const ws2 = wb2.getWorksheet('blort');
    const styleId: number | undefined = ws2.getColumn(1).styleId;

    expect(styleId).to.be.a('number');
  });
});
