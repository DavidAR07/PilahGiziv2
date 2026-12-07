(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGAcuan = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SUMBER = 'https://jdih.kemkes.go.id/storage/documents/pdfs/2019permenkes028.pdf#page=7';
  const NUTRIEN = { energy: 'Energi', protein: 'Protein', fat: 'Lemak total', carbs: 'Karbohidrat', fiber: 'Serat' };
  const rental = ['18', '19–29', '30–49', '50–64', '65–80', 'Di atas 80'];
  const baris = [
    [[2650,75,85,400,37],[2650,65,75,430,37],[2550,65,70,415,36],[2150,65,60,340,30],[1800,64,50,275,25],[1600,64,45,235,22]],
    [[2100,65,70,300,29],[2250,60,65,360,32],[2150,60,60,340,30],[1800,60,50,280,25],[1550,58,45,230,22],[1400,58,40,200,20]]
  ];
  const pilihan = ['Laki-laki','Perempuan'].flatMap((nama, g) => rental.map((usia, i) => ({
    id: `${g}-${i}`, label: `${nama}, ${usia.toLowerCase()} tahun`,
    nilai: Object.fromEntries(Object.keys(NUTRIEN).map((key, j) => [key, baris[g][i][j]]))
  })));
  const cari = id => pilihan.find(o => o.id === id) || null;
  return { SUMBER, NUTRIEN, pilihan, cari };
});
