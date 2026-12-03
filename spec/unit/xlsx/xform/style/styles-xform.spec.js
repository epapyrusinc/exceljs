const fs = require('fs');
const {PassThrough} = require('readable-stream');

const testXformHelper = require('../test-xform-helper');

const StylesXform = verquire('xlsx/xform/style/styles-xform');
const XmlStream = verquire('utils/xml-stream');
const parseSax = verquire('utils/parse-sax');

const expectations = [
  {
    title: 'Styles with fonts',
    create() {
      return new StylesXform();
    },
    preparedModel: require('./data/styles.1.1.json'),
    xml: fs.readFileSync(`${__dirname}/data/styles.1.2.xml`).toString(),
    get parsedModel() {
      return this.preparedModel;
    },
    tests: ['render', 'renderIn', 'parse'],
  },
];

async function parseStyles(xml) {
  const stream = new PassThrough();
  stream.end(
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${xml}</styleSheet>`
  );
  const stylesXform = new StylesXform();
  await stylesXform.parseStream(stream);
  return stylesXform;
}

describe('StylesXform', () => {
  testXformHelper(expectations);

  it('Parses styles with 26 dxfs including a border dxf containing vertical/horizontal tags', () =>
    new Promise((resolve, reject) => {
      const xml = fs.readFileSync(`${__dirname}/data/styles.dxfs.26.xml`);
      const stream = new PassThrough();
      stream.end(xml);

      const xform = new StylesXform();
      xform
        .parse(parseSax(stream))
        .then(model => {
          expect(model.dxfs).to.be.an('array').with.lengthOf(26);

          // the border dxf (12th entry) must parse without breaking subsequent dxfs
          expect(model.dxfs[11].border).to.deep.equal({
            left: {style: 'thin', color: {argb: 'FFFF0000'}},
            right: {style: 'thin', color: {argb: 'FFFF0000'}},
          });

          // ensure we didn't stop parsing at the border dxf
          expect(model.dxfs[25].fill.type).to.equal('pattern');
          expect(model.dxfs[25].fill.bgColor).to.deep.equal({
            theme: 0,
            tint: -0.14996795556505021,
          });

          resolve();
        })
        .catch(reject);
    }));

  it('returns no style model when styles.xml has no cellXfs', async () => {
    expect((await parseStyles('')).getStyleModel(0)).to.be.null();
  });

  it('returns an empty style model when styles.xml has no fonts, fills or borders', async () => {
    const stylesXform = await parseStyles(
      '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>'
    );

    expect(stylesXform.getStyleModel(0)).to.deep.equal({});
  });

  describe('As StyleManager', () => {
    it('Renders empty model', () => {
      const stylesXform = new StylesXform(true);
      const expectedXml = fs
        .readFileSync(`${__dirname}/data/styles.2.2.xml`)
        .toString();

      const xmlStream = new XmlStream();
      stylesXform.render(xmlStream);

      expect(xmlStream.xml).xml.to.equal(expectedXml);
    });
  });
});
