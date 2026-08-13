Page({
  data: {
    histories: []   // 历史数组
  },
  onShow() {
    const histories = wx.getStorageSync('rgbHistory') || [];
    histories.reverse();
    histories.forEach(h => {
      const d = new Date(h.saveTime);
      h.dateStr = `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    });
    this.setData({ histories });
    //console.log('onShow 读到长度', histories.length);
    //this.setData({ histories }, () => {
      //console.log('setData 完成');
    //});
  },
  // 清空本地记录
  clearHistory() {
    wx.showModal({
      title: '提示',
      content: '确定清空所有记录？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('rgbHistory');
          this.setData({ histories: [] });
        }
      }
    });
  },
  forceReload() {
    const histories = wx.getStorageSync('rgbHistory') || [];
    console.log('手动刷新长度：', histories.length);
    this.setData({ histories });
  }
});
