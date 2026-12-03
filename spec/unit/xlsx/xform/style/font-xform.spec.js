const testXformHelper = require('../test-xform-helper');

const FontXform = verquire('xlsx/xform/style/font-xform');

const expectations = [
  {
    title: 'green bold',
    create() {
      return new FontXform();
    },
    preparedModel: {
      bold: true,
      size: 14,
      color: {argb: 'FF00FF00'},
      name: 'Calibri',
      family: 2,
      scheme: 'minor',
    },
    xml: '<font><b/><color rgb="FF00FF00"/><family val="2"/><scheme val="minor"/><sz val="14"/><name val="Calibri"/></font>',
    get parsedModel() {
      return this.preparedModel;
    },
    tests: ['render', 'renderIn', 'parse'],
  },
  {
    title: 'rPr tag',
    create() {
      return new FontXform({tagName: 'rPr', fontNameTag: 'rFont'});
    },
    preparedModel: {
      italic: true,
      size: 14,
      color: {argb: 'FF00FF00'},
      name: 'Calibri',
      family: 2,
      scheme: 'minor',
    },
    xml: '<rPr><i/><color rgb="FF00FF00"/><family val="2"/><scheme val="minor"/><sz val="14"/><rFont val="Calibri"/></rPr>',
    get parsedModel() {
      return this.preparedModel;
    },
    tests: ['render', 'renderIn', 'parse'],
  },
  {
    title: 'decimal size (ECMA-376 Part 1 §18.4.11, sz is a double)',
    create() {
      return new FontXform();
    },
    preparedModel: {size: 10.5, name: 'Malgun Gothic'},
    xml: '<font><sz val="10.5"/><name val="Malgun Gothic"/></font>',
    get parsedModel() {
      return this.preparedModel;
    },
    tests: ['render', 'renderIn', 'parse'],
  },
];

describe('FontXform', () => {
  testXformHelper(expectations);
});
