'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createStore() {
  return {
    sheets: {},
    props: {},
    cache: {},
    now: Date.now(),
    logs: [],
  };
}

function sheetObj(store, name) {
  if (!store.sheets[name]) {
    store.sheets[name] = { name, rows: [], hidden: false, frozen: 0 };
  }
  return store.sheets[name];
}

function range(sheet, row, col, numRows, numCols) {
  const r = {
    getValue() {
      const line = sheet.rows[row - 1] || [];
      return line[col - 1] == null ? '' : line[col - 1];
    },
    getValues() {
      const out = [];
      for (let i = 0; i < numRows; i++) {
        const line = sheet.rows[row - 1 + i] || [];
        const vals = [];
        for (let j = 0; j < numCols; j++) vals.push(line[col - 1 + j] == null ? '' : line[col - 1 + j]);
        out.push(vals);
      }
      return out;
    },
    setValue(v) {
      return r.setValues([[v]]);
    },
    setValues(values) {
      for (let i = 0; i < values.length; i++) {
        const rr = row - 1 + i;
        while (sheet.rows.length <= rr) sheet.rows.push([]);
        for (let j = 0; j < values[i].length; j++) {
          sheet.rows[rr][col - 1 + j] = values[i][j];
        }
      }
      return r;
    },
    setNumberFormat() { return r; },
    setFontWeight() { return r; },
    clearContent() {
      for (let i = 0; i < numRows; i++) {
        const rr = row - 1 + i;
        if (!sheet.rows[rr]) continue;
        for (let j = 0; j < numCols; j++) sheet.rows[rr][col - 1 + j] = '';
      }
      return r;
    },
  };
  return r;
}

function wrapSheet(store, data) {
  return {
    getName() { return data.name; },
    setName(n) {
      delete store.sheets[data.name];
      data.name = n;
      store.sheets[n] = data;
      return this;
    },
    getLastRow() {
      for (let i = data.rows.length - 1; i >= 0; i--) {
        if ((data.rows[i] || []).some((c) => String(c || '') !== '')) return i + 1;
      }
      return 0;
    },
    getLastColumn() {
      let max = 0;
      for (const row of data.rows) max = Math.max(max, (row || []).length);
      return max;
    },
    getMaxRows() { return Math.max(100, data.rows.length); },
    getRange(row, col, numRows, numCols) {
      if (numRows == null) return range(data, row, col, 1, 1);
      return range(data, row, col, numRows, numCols || 1);
    },
    setFrozenRows(n) { data.frozen = n; },
    hideSheet() { data.hidden = true; },
    deleteRow(n) { data.rows.splice(n - 1, 1); },
    clear() { data.rows = []; return this; },
  };
}

function loadBackend(store) {
  const spreadsheet = {
    getName() { return 'PickrMock'; },
    getSheetByName(name) {
      return store.sheets[name] ? wrapSheet(store, store.sheets[name]) : null;
    },
    getSheets() {
      const names = Object.keys(store.sheets);
      if (!names.length) sheetObj(store, 'Fack');
      return Object.keys(store.sheets).map((n) => wrapSheet(store, store.sheets[n]));
    },
    insertSheet(name) {
      return wrapSheet(store, sheetObj(store, name));
    },
  };

  const context = {
    console,
    Date: class extends Date {
      constructor(...args) {
        if (args.length) super(...args);
        else super(store.now);
      }
      static now() { return store.now; }
    },
    JSON,
    Math,
    String,
    Number,
    Object,
    Array,
    Set,
    Map,
    Intl,
    Logger: { log(msg) { store.logs.push(String(msg)); } },
    SpreadsheetApp: {
      getActiveSpreadsheet() { return spreadsheet; },
      openById() { return spreadsheet; },
      getUi() { throw new Error('no ui'); },
    },
    LockService: {
      getScriptLock() {
        return { waitLock() {}, releaseLock() {} };
      },
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(text) {
        return {
          text,
          setMimeType() { return this; },
          getContent() { return this.text; },
        };
      },
    },
    CacheService: {
      getScriptCache() {
        return {
          get(k) {
            const e = store.cache[k];
            if (!e || e.exp <= store.now) return null;
            return e.v;
          },
          put(k, v, ttl) {
            store.cache[k] = { v: String(v), exp: store.now + (Number(ttl) || 0) * 1000 };
          },
          remove(k) { delete store.cache[k]; },
        };
      },
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(k) { return store.props[k] || null; },
          setProperty(k, v) { store.props[k] = String(v); },
        };
      },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      getUuid() { return crypto.randomUUID(); },
      computeDigest(_alg, text) {
        return Array.from(crypto.createHash('sha256').update(String(text), 'utf8').digest());
      },
      computeHmacSha256Signature(text, key) {
        const buf = crypto.createHmac('sha256', String(key)).update(String(text), 'utf8').digest();
        return Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
      },
      formatDate(date, tz, fmt) {
        const d = date instanceof Date ? date : new Date(date);
        const delar = new Intl.DateTimeFormat('sv-SE', {
          timeZone: tz || 'Europe/Stockholm',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        }).formatToParts(d);
        const m = {};
        for (const del of delar) m[del.type] = del.value;
        if (String(fmt || '').indexOf('HH') !== -1) {
          return `${m.year}-${m.month}-${m.day} ${m.hour}:${m.minute}:${m.second}`;
        }
        return `${m.year}-${m.month}-${m.day}`;
      },
    },
  };
  context.global = context;
  vm.createContext(context);
  const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Kod.gs'), 'utf8');
  vm.runInContext(src, context);
  sheetObj(store, 'Fack');
  return context;
}

function parseSvar(output) {
  return JSON.parse(output.getContent());
}

function post(ctx, data) {
  return parseSvar(ctx.doPost({ postData: { contents: JSON.stringify(data) } }));
}

function get(ctx, params) {
  return parseSvar(ctx.doGet({ parameter: params || {} }));
}

module.exports = { createStore, loadBackend, post, get };
