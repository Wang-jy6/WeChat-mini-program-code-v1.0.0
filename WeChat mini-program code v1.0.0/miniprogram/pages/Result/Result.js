Page({
  data: {
    channel: '',          // R/G/B
    detectVal: '',        // 比值
    detectConc: '',       // 浓度
    concUnit: '',         // 单位
    k: 0,
    b: 0,
    curveStr: "",
    r2Str: "",
    stdUnit: ""
  },
  onLoad() {
    // 读取拟合参数、通道、比值、单位
    const channelIndex = wx.getStorageSync('channelIndex') || 0;
    const channel = ['R', 'G', 'B'][channelIndex] || 'R';
    const k = wx.getStorageSync('curveK') || 0;
    const b = wx.getStorageSync('curveB') || 0;
    const formula = wx.getStorageSync('curveFormula') || '';
    const r2Str = wx.getStorageSync('curveR2') || '';
    const concUnit = wx.getStorageSync('curveUnit') || '';
    const ratios = wx.getStorageSync('ratios') || {};
    const detectVal = ratios[channel] || '';
    this.setData({
      channel,
      k,
      b,
      curveStr: formula,
      r2Str,
      concUnit,
      detectVal,
      stdUnit: concUnit
    });
  },
  onDetectValInput(e) {
    this.setData({ detectVal: e.detail.value });
  },
  onUnitInput(e) {
    this.setData({ concUnit: e.detail.value });
  },
  calcConc() {
    const { detectVal, k, b } = this.data;
    if (!detectVal) {
      wx.showToast({ title: 'Please input ratio', icon: 'none' });
      return;
    }
    // 反推浓度公式： conc = (ratio - b)/k
    const c = (Number(detectVal) - b) / k;
    this.setData({ detectConc: c.toFixed(4) });
  },
  goBackHome() {
    wx.redirectTo({ url: '/pages/index/index' });
  },
  goToPrevPage() {
    wx.navigateBack();
  }
});
