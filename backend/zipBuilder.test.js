const zlib = require('zlib');
const { buildZipBuffer, sanitizeZipEntryName } = require('./zipBuilder');

describe('zipBuilder', () => {
  it('geçerli PKZIP arşivi üretir, Türkçe dosya adlarını korur ve yinelenen adları ayırır', () => {
    const content1 = Buffer.from('Merhaba Selçuk Üniversitesi!', 'utf8');
    const content2 = Buffer.from('İkinci belge içeriği', 'utf8');

    const zip = buildZipBuffer([
      { name: '202633001_Öğrenci_Belgesi.pdf', content: content1 },
      { name: '202633001_Öğrenci_Belgesi.pdf', content: content2 }
    ]);

    // Local file header magic PK\x03\x04
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    // EOCD signature at end - 22
    const eocdOffset = zip.length - 22;
    expect(zip.readUInt32LE(eocdOffset)).toBe(0x06054b50);
    expect(zip.readUInt16LE(eocdOffset + 8)).toBe(2);
    expect(zip.readUInt16LE(eocdOffset + 10)).toBe(2);

    // Parse first entry and inflate to verify lossless content
    const nameLen1 = zip.readUInt16LE(26);
    const compSize1 = zip.readUInt32LE(18);
    const name1 = zip.subarray(30, 30 + nameLen1).toString('utf8');
    const comp1 = zip.subarray(30 + nameLen1, 30 + nameLen1 + compSize1);

    expect(name1).toBe('202633001_Öğrenci_Belgesi.pdf');
    expect(zlib.inflateRawSync(comp1).toString('utf8')).toBe('Merhaba Selçuk Üniversitesi!');

    // Parse second entry and verify deduplicated name
    const offset2 = 30 + nameLen1 + compSize1;
    expect(zip.readUInt32LE(offset2)).toBe(0x04034b50);
    const nameLen2 = zip.readUInt16LE(offset2 + 26);
    const compSize2 = zip.readUInt32LE(offset2 + 18);
    const name2 = zip.subarray(offset2 + 30, offset2 + 30 + nameLen2).toString('utf8');
    const comp2 = zip.subarray(offset2 + 30 + nameLen2, offset2 + 30 + nameLen2 + compSize2);

    expect(name2).toBe('202633001_Öğrenci_Belgesi (2).pdf');
    expect(zlib.inflateRawSync(comp2).toString('utf8')).toBe('İkinci belge içeriği');
  });

  it('geçersiz dosya yolu karakterlerini temizler', () => {
    expect(sanitizeZipEntryName('a/b\\c:d*e?f.pdf')).toBe('a_b_c_d_e_f.pdf');
  });
});
