/*
  script.js
  - 説明: shelters.json を読み込み、Leaflet地図上にマーカーを表示する。
  - マーカーは status に応じて色分け（不足: 赤 / 手配中: 黄 / 完了: 緑）
  - マーカークリックで詳細ポップアップ。編集ボタンは指定フォームへ遷移（README参照）。
  - ユーザーは初期表示エリアを選択できる（都道府県リスト）。
*/

const map = L.map('map').setView([35.7, 139.7], 5);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

let shelters = [];
let markers = L.layerGroup().addTo(map);

// 都道府県中心座標（簡易）
const prefectures = {
  "日本全体": {lat:35.7, lng:139.7, zoom:5},
  "北海道": {lat:43.06417, lng:141.34694, zoom:5},
  "青森": {lat:40.82444, lng:140.74, zoom:7},
  "岩手": {lat:39.70361, lng:141.1525, zoom:7},
  "宮城": {lat:38.26889, lng:140.87194, zoom:7},
  "秋田": {lat:39.71861, lng:140.1025, zoom:7},
  "山形": {lat:38.24056, lng:140.36333, zoom:7},
  "福島": {lat:37.75, lng:140.46778, zoom:7},
  "茨城": {lat:36.34139, lng:140.44667, zoom:8},
  "栃木": {lat:36.56583, lng:139.88361, zoom:8},
  "群馬": {lat:36.39111, lng:139.06083, zoom:8},
  "埼玉": {lat:35.85694, lng:139.64889, zoom:8},
  "千葉": {lat:35.60472, lng:140.12333, zoom:8},
  "東京": {lat:35.68944, lng:139.69167, zoom:10},
  "神奈川": {lat:35.44778, lng:139.6425, zoom:9},
  "新潟": {lat:37.90222, lng:139.02361, zoom:7},
  "富山": {lat:36.69528, lng:137.21139, zoom:8},
  "石川": {lat:36.59444, lng:136.62556, zoom:8},
  "福井": {lat:36.06528, lng:136.22194, zoom:8},
  "山梨": {lat:35.66444, lng:138.56833, zoom:9},
  "長野": {lat:36.65139, lng:138.18111, zoom:7},
  "岐阜": {lat:35.39111, lng:136.72222, zoom:8},
  "静岡": {lat:34.97694, lng:138.38306, zoom:8},
  "愛知": {lat:35.18028, lng:136.90667, zoom:9},
  "三重": {lat:34.73028, lng:136.50861, zoom:8},
  "滋賀": {lat:35.00444, lng:135.86833, zoom:9},
  "京都": {lat:35.02139, lng:135.75556, zoom:9},
  "大阪": {lat:34.68639, lng:135.52, zoom:10},
  "兵庫": {lat:34.69139, lng:135.18306, zoom:9},
  "奈良": {lat:34.68528, lng:135.83278, zoom:9},
  "和歌山": {lat:34.22611, lng:135.1675, zoom:9},
  "鳥取": {lat:35.50361, lng:134.23833, zoom:9},
  "島根": {lat:35.47222, lng:133.05056, zoom:8},
  "岡山": {lat:34.66167, lng:133.935, zoom:9},
  "広島": {lat:34.39639, lng:132.45944, zoom:8},
  "山口": {lat:34.18583, lng:131.47139, zoom:8},
  "徳島": {lat:34.06583, lng:134.55944, zoom:9},
  "香川": {lat:34.34028, lng:134.04333, zoom:9},
  "愛媛": {lat:33.84167, lng:132.765, zoom:8},
  "高知": {lat:33.55972, lng:133.53111, zoom:8},
  "福岡": {lat:33.60639, lng:130.41806, zoom:8},
  "佐賀": {lat:33.24944, lng:130.29889, zoom:9},
  "長崎": {lat:32.74472, lng:129.87361, zoom:8},
  "熊本": {lat:32.78972, lng:130.74167, zoom:8},
  "大分": {lat:33.23806, lng:131.6125, zoom:8},
  "宮崎": {lat:31.91111, lng:131.42389, zoom:8},
  "鹿児島": {lat:31.56028, lng:130.55806, zoom:7},
  "沖縄": {lat:26.2125, lng:127.68111, zoom:7}
};

function populateRegionSelect(){
  const sel = document.getElementById('regionSelect');
  for(const key of Object.keys(prefectures)){
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = key;
    sel.appendChild(opt);
  }
  sel.value = '日本全体';
}

function colorByStatus(status){
  if(status === '不足') return 'red';
  if(status === '手配中') return 'orange';
  if(status === '完了') return 'green';
  return 'blue';
}

function createMarker(shelter){
  const stat = shelter.status || inferStatusFromNeeds(shelter.needs);
  const color = colorByStatus(stat);
  const icon = L.circleMarker([shelter.lat, shelter.lng], {
    radius: 10, fillOpacity: 0.9, color: color, weight:1
  });
  const popupHtml = `<strong>${shelter.name}</strong><br/>
    ${shelter.location || ''}<br/>
    <em>状態:</em> ${stat} <br/>
    <em>最終更新:</em> ${shelter.last_updated || ''}<br/>
    <details>
      <summary>必要物資</summary>
      <ul>${Object.entries(shelter.needs || {}).map(e=>'<li>'+e[0]+': '+e[1]+'</li>').join('')}</ul>
    </details>
    <p><a href="#" onclick="openEditForm('${shelter.id}')">編集／支援を報告する（フォームへ）</a></p>
    <p><small>assigned_to: ${shelter.assigned_to || '—'}</small></p>
  `;
  icon.bindPopup(popupHtml);
  icon.addTo(markers);
  return icon;
}

function inferStatusFromNeeds(needs){
  for(const v of Object.values(needs||{})){
    if(typeof v === 'number' && v >= 100) return '不足';
    if(typeof v === 'number' && v > 0 && v < 100) return '手配中';
  }
  // none or zeros
  return '完了';
}

function openEditForm(id){
  // READMEに記載したGoogleフォーム（テンプレート）URLに遷移する想定
  // フォーム側で避難所IDを自動入力するため、クエリパラメータで渡す
  const baseForm = 'https://forms.example.com/shelter-form'; // README参照: 実運用ではここを差し替える
  const url = baseForm + '?entry.shelter_id=' + encodeURIComponent(id);
  window.open(url, '_blank');
}

function renderList(filtered=null){
  const container = document.getElementById('shelterList');
  container.innerHTML = '';
  const list = filtered || shelters;
  if(list.length === 0){
    container.innerHTML = '<p>該当する避難所はありません。</p>'; return;
  }
  for(const s of list){
    const div = document.createElement('div');
    div.className = 'shelter-item';
    div.innerHTML = `<strong>${s.name}</strong> <span>(${s.id})</span><br/>
      状態: ${s.status || inferStatusFromNeeds(s.needs)}<br/>
      必要物資: ${Object.entries(s.needs||{}).map(e=>e[0]+':'+e[1]).join(', ')}<br/>
      <button onclick="map.setView([${s.lat}, ${s.lng}], 12)">地図で表示</button>
      <button onclick="openEditForm('${s.id}')">編集／支援報告</button>
    `;
    container.appendChild(div);
  }
}

function applyFilter(){
  const status = document.getElementById('statusFilter').value;
  const item = document.getElementById('itemFilter').value;
  let filtered = shelters.slice();
  if(status){
    filtered = filtered.filter(s => (s.status || inferStatusFromNeeds(s.needs)) === status);
  }
  if(item){
    filtered = filtered.filter(s => (s.needs && s.needs[item] && s.needs[item] > 0));
  }
  renderList(filtered);
  refreshMarkers(filtered);
}

function resetFilter(){
  document.getElementById('statusFilter').value = '';
  document.getElementById('itemFilter').value = '';
  renderList(shelters);
  refreshMarkers(shelters);
}

function refreshMarkers(list){
  markers.clearLayers();
  const display = list || shelters;
  for(const s of display) createMarker(s);
}

async function loadData(){
  try {
    const res = await fetch('shelters.json');
    shelters = await res.json();
    renderList(shelters);
    refreshMarkers(shelters);
  } catch(e){
    console.error('データ読み込みエラー', e);
    alert('shelters.json の読み込みに失敗しました。ローカルで開いている場合は、ブラウザのセキュリティ制限のため fetch が失敗することがあります。GitHub Pages 上での公開を推奨します。');
  }
}

document.getElementById('applyFilter').addEventListener('click', applyFilter);
document.getElementById('resetFilter').addEventListener('click', resetFilter);
document.getElementById('goBtn').addEventListener('click', () => {
  const sel = document.getElementById('regionSelect').value;
  const c = prefectures[sel] || prefectures['日本全体'];
  map.setView([c.lat, c.lng], c.zoom);
});
document.getElementById('centerAllBtn').addEventListener('click', () => {
  const c = prefectures['日本全体'];
  map.setView([c.lat, c.lng], c.zoom);
});

populateRegionSelect();
loadData();
