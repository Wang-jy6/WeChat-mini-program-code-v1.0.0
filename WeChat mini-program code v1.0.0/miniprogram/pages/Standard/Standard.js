const WxParse = require('../../components/wxParse/wxParse');
Page({
  data: {
    stdPoints: [
      { conc: "", expR: "", expG: "", expB: "", ctrlR: "", ctrlG: "", ctrlB: "" },
      { conc: "", expR: "", expG: "", expB: "", ctrlR: "", ctrlG: "", ctrlB: "" }
    ],
    channelList: ['R', 'G', 'B'],
    channelIndex: 0,
    unit: "mg/L",
    rgbHistory: [],
    canvasW: 300, // 默认宽度
    canvasH: 180  // 默认高度
  },
  onLoad() {
    // 保证canvas宽度自适应（仅标准曲线页面）
    this.setCanvasSize();
    // 载入缓存等（和你原来一致）
    const expRGB  = wx.getStorageSync('expRGB')  || {};
    const ctrlRGB = wx.getStorageSync('ctrlRGB') || {};
    if (expRGB.R && ctrlRGB.R) {
      let arr = wx.getStorageSync('stdPoints') || [];
      const np = {
        conc: '',
        expR: expRGB.R,  ctrlR: ctrlRGB.R,
        expG: expRGB.G,  ctrlG: ctrlRGB.G,
        expB: expRGB.B,  ctrlB: ctrlRGB.B
      };
      if (!arr.some(p => JSON.stringify(p) === JSON.stringify(np))) {
        arr.unshift(np);
        wx.setStorageSync('stdPoints', arr);
      }
      this.setData({ stdPoints: arr });
    }
    const stdPoints    = wx.getStorageSync('stdPoints');
    const channelIndex = wx.getStorageSync('channelIndex');
    const unit         = wx.getStorageSync('curveUnit');
    if (stdPoints)    this.setData({ stdPoints });
    if (typeof channelIndex === 'number') this.setData({ channelIndex });
    if (unit)         this.setData({ unit });
    const formula = wx.getStorageSync('curveFormula') || '';
    const r2Str   = wx.getStorageSync('curveR2')      || '';
    if (formula || r2Str) {
      this.setData({ formula, r2Str });
    }
    const rgbHistory = wx.getStorageSync('rgbHistory') || [];
    this.setData({ rgbHistory });
  },
  setCanvasSize() {
    // 动态获取容器宽度，自适应canvas大小
    const query = wx.createSelectorQuery();
    query.select('.std-canvas-container').boundingClientRect(rect => {
      if (rect && rect.width) {
        // 设为容器宽度，高度按比例定180px左右
        this.setData({
          canvasW: parseInt(rect.width),
          canvasH: Math.round(rect.width * 0.6)
        });
      }
    }).exec();
  },
  onReady() {
    this.setCanvasSize();
  },
  onStdInput(e) {
    const idx   = e.currentTarget.dataset.idx;
    const field = e.currentTarget.dataset.field;
    const arr   = JSON.parse(JSON.stringify(this.data.stdPoints));
    arr[idx][field] = e.detail.value;
    this.setData({ stdPoints: arr });
  },
  addStdPoint() {
    const arr = JSON.parse(JSON.stringify(this.data.stdPoints));
    arr.push({ conc: "", expR: "", expG: "", expB: "", ctrlR: "", ctrlG: "", ctrlB: "" });
    this.setData({ stdPoints: arr });
  },
  onChannelChange(e) {
    this.setData({ channelIndex: e.detail.value });
  },
  onUnitInput(e) {
    this.setData({ unit: e.detail.value });
  },
  fitCurve() {
    // 和你原本一致，略
    const ch      = this.data.channelList[this.data.channelIndex];
    const expKey  = 'exp'  + ch;
    const ctrlKey = 'ctrl' + ch;
    const pts = this.data.stdPoints.filter(p =>
      p.conc   !== '' &&
      p[expKey]   !== '' &&
      p[ctrlKey]  !== '' &&
      Number(p[ctrlKey]) !== 0
    );
    if (pts.length < 2) {
      wx.showToast({ title: 'At least 2 valid points required', icon: 'none' });
      return;
    }
    // 线性回归
    const n = pts.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    const plotData = [];
    pts.forEach(p => {
      const x = Number(p.conc);
      const y = Number(p[expKey]) / Number(p[ctrlKey]);
      plotData.push({ x, y });
      sumX  += x;
      sumY  += y;
      sumXY += x*y;
      sumXX += x*x;
    });
    const k = (n*sumXY - sumX*sumY) / (n*sumXX - sumX*sumX);
    const b = (sumY - k*sumX) / n;
    // R²
    const meanY = sumY / n;
    let sst = 0, sse = 0;
    plotData.forEach(p => {
      const yFit = k*p.x + b;
      sst += (p.y - meanY)**2;
      sse += (p.y - yFit)**2;
    });
    const r2     = 1 - sse/sst;
    const formula= `Ratio = ${k.toFixed(4)} × Conc + ${b.toFixed(4)}`;
    const r2Str  = `R² = ${r2.toFixed(4)}`;
    this.setData({ curveK: k, curveB: b, formula, r2Str });
    wx.setStorageSync('stdPoints',   this.data.stdPoints);
    wx.setStorageSync('channelIndex', this.data.channelIndex);
    wx.setStorageSync('curveUnit',    this.data.unit);
    wx.setStorageSync('curveFormula', formula);
    wx.setStorageSync('curveR2',      r2Str);
    wx.setStorageSync('curveK',       k);
    wx.setStorageSync('curveB',       b);
    // 绘制
    this.drawCanvas(plotData, k, b);
  },
  drawCanvas(data, k, b) {
    // 用最新的canvasW/canvasH
    const ctx = wx.createCanvasContext('myCanvas', this);
    const { canvasW, canvasH, unit } = this.data;
    // 数据边界
    const xs = data.map(p => p.x), ys = data.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    // 边距与刻度
    const padding = 30;
    const xTicks = 5, yTicks = 5;
    const xStep  = (maxX - minX) / (xTicks - 1) || 1;
    const yStep  = (maxY - minY) / (yTicks - 1) || 1;
    const scaleX = (canvasW - 2 * padding) / ((maxX - minX) || 1);
    const scaleY = (canvasH - 2 * padding) / ((maxY - minY) || 1);
    const toX = x => padding + (x - minX) * scaleX;
    const toY = y => canvasH - padding - (y - minY) * scaleY;
    ctx.clearRect(0, 0, canvasW, canvasH);
    // 坐标轴
    ctx.setStrokeStyle('#888'); ctx.setLineWidth(1.5);
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, canvasH - padding);
    ctx.lineTo(canvasW - padding, canvasH - padding);
    ctx.stroke();
    // 刻度线与刻度值
    ctx.setFontSize(11); ctx.setFillStyle('#444');
    // Y 轴刻度
    for (let i = 0; i < yTicks; i++) {
      const yVal = minY + yStep * i;
      const yPos = toY(yVal);
      ctx.beginPath();
      ctx.moveTo(padding - 5, yPos);
      ctx.lineTo(padding, yPos);
      ctx.stroke();
      ctx.fillText(yVal.toFixed(2), padding - 42, yPos + 4);
    }
    // X 轴刻度
    for (let i = 0; i < xTicks; i++) {
      const xVal = minX + xStep * i;
      const xPos = toX(xVal);
      ctx.beginPath();
      ctx.moveTo(xPos, canvasH - padding);
      ctx.lineTo(xPos, canvasH - padding + 5);
      ctx.stroke();
      ctx.fillText(xVal.toFixed(2), xPos - 14, canvasH - padding + 18);
    }
    // Y 轴标签
    ctx.save();
    ctx.setFontSize(14); ctx.setFillStyle('#2266cc');
    ctx.translate(padding - 56, canvasH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Ratio', 0, 0);
    ctx.restore();
    // X 轴标签
    ctx.setFontSize(14); ctx.setFillStyle('#2266cc');
    ctx.fillText(
      `Concentration (${unit})`,
      canvasW / 2 - 54,
      canvasH - padding + 36
    );
    // 数据点
    ctx.setFillStyle('#1a91fa');
    data.forEach(p => {
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.y), 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // 拟合直线
    ctx.setStrokeStyle('#d21b3d'); ctx.setLineWidth(2);
    ctx.beginPath();
    ctx.moveTo(toX(minX), toY(k * minX + b));
    ctx.lineTo(toX(maxX), toY(k * maxX + b));
    ctx.stroke();
    ctx.draw();
  },
  clearStdPoints() {
    wx.showModal({
      title: '提示',
      content: '确定清空所有标准点？',
      success: res => {
        if (res.confirm) {
          const empty = [{ conc:"",expR:"",expG:"",expB:"",ctrlR:"",ctrlG:"",ctrlB:"" }];
          wx.setStorageSync('stdPoints', empty);
          this.setData({ stdPoints: empty });
          wx.showToast({ title:'已清空', icon:'success' });
        }
      }
    });
  },
  goBackHome() {
    wx.redirectTo({ url: '/pages/index/index' });
  },
  goToPrevPage() {
    wx.navigateBack();
  },
  goToResultPage() {
    wx.navigateTo({ url: '/pages/result/result' });
  }
});
