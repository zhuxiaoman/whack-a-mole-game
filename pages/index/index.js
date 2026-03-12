// pages/index/index.js

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 游戏状态
    score: 0,
    timeLeft: 60,
    level: 1,
    combo: 0,
    comboBonus: 0,
    hits: 0,
    misses: 0,

    // 洞口状态
    holes: Array(9).fill(null).map(() => ({
      isVisible: false,
      moleType: 'normal', // normal, golden
      hit: false,
      timer: null
    })),

    // 游戏控制
    gameStarted: false,
    gamePaused: false,
    gameOver: false,
    gameReady: false,

    // 难度设置
    selectedDifficulty: 'normal',
    difficultySettings: {
      easy: { interval: 1500, duration: 1200, time: 60, goldenChance: 0.05 },
      normal: { interval: 1000, duration: 800, time: 60, goldenChance: 0.1 },
      hard: { interval: 700, duration: 500, time: 60, goldenChance: 0.15 },
      extreme: { interval: 500, duration: 350, time: 45, goldenChance: 0.2 }
    },

    // 定时器
    gameInterval: null,
    countdownTimer: null,
    moleInterval: null,
    comboTimer: null,

    // 游戏结束数据
    finalScore: 0,
    finalLevel: 1,
    maxComboReached: 0,
    hits: 0,
    achievements: [],
    isNewRecord: false,

    // 特效
    showHitEffect: false,
    hitEffectX: 0,
    hitEffectY: 0,
    lastHitScore: 0,

    // 统计数据
    totalGames: 0,
    highScore: 0,
    totalHits: 0,
    maxCombo: 0
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function () {
    this.loadGameStats();
    this.initGame();
  },

  /**
   * 加载游戏统计数据
   */
  loadGameStats: function() {
    try {
      const stats = wx.getStorageSync('whackMoleStats');
      if (stats) {
        this.setData({
          totalGames: stats.totalGames || 0,
          highScore: stats.highScore || 0,
          totalHits: stats.totalHits || 0,
          maxCombo: stats.maxCombo || 0
        });
      }
    } catch (e) {
      console.log('加载统计数据失败', e);
    }
  },

  /**
   * 保存游戏统计数据
   */
  saveGameStats: function() {
    try {
      const stats = {
        totalGames: this.data.totalGames,
        highScore: this.data.highScore,
        totalHits: this.data.totalHits,
        maxCombo: this.data.maxCombo
      };
      wx.setStorageSync('whackMoleStats', stats);
    } catch (e) {
      console.log('保存统计数据失败', e);
    }
  },

  /**
   * 初始化游戏
   */
  initGame: function() {
    this.setData({
      gameReady: true
    });
  },

  /**
   * 选择难度
   */
  selectDifficulty: function(e) {
    const difficulty = e.currentTarget.dataset.difficulty;
    this.setData({
      selectedDifficulty: difficulty
    });
    this.playVibrate('light');
  },

  /**
   * 开始游戏
   */
  startGame: function() {
    this.resetGame();

    const settings = this.data.difficultySettings[this.data.selectedDifficulty];
    this.setData({
      gameStarted: true,
      gamePaused: false,
      gameOver: false,
      timeLeft: settings.time,
      score: 0,
      level: 1,
      combo: 0,
      hits: 0,
      misses: 0
    });

    this.playVibrate('medium');
    this.startCountdown();
    this.startMoleAppearance();
  },

  /**
   * 开始倒计时
   */
  startCountdown: function() {
    const settings = this.data.difficultySettings[this.data.selectedDifficulty];
    let timeLeft = settings.time;

    this.countdownTimer = setInterval(() => {
      if (!this.data.gamePaused && this.data.gameStarted && !this.data.gameOver) {
        timeLeft--;
        this.setData({
          timeLeft: timeLeft
        });

        // 根据剩余时间调整等级
        const newLevel = Math.max(1, Math.floor((settings.time - timeLeft) / 10) + 1);
        if (newLevel !== this.data.level) {
          this.setData({
            level: newLevel
          });
          this.playVibrate('light');
        }

        // 时间警告
        if (timeLeft <= 10 && timeLeft > 0) {
          this.playVibrate('light');
        }

        if (timeLeft <= 0) {
          this.endGame();
        }
      }
    }, 1000);
  },

  /**
   * 开始随机出现地鼠
   */
  startMoleAppearance: function() {
    const showMole = () => {
      if (!this.data.gamePaused && this.data.gameStarted && !this.data.gameOver) {
        this.showRandomMole();
      }
      const settings = this.data.difficultySettings[this.data.selectedDifficulty];
      const interval = Math.max(settings.interval - (this.data.level - 1) * 50, 250);
      this.moleInterval = setTimeout(showMole, interval);
    };
    showMole();
  },

  /**
   * 随机显示一个地鼠
   */
  showRandomMole: function() {
    // 找到所有空闲的洞口
    const availableHoles = this.data.holes
      .map((hole, index) => ({ ...hole, index }))
      .filter(hole => !hole.isVisible);

    if (availableHoles.length === 0) return;

    const settings = this.data.difficultySettings[this.data.selectedDifficulty];

    // 随机选择一个洞口
    const randomHole = availableHoles[Math.floor(Math.random() * availableHoles.length)];
    const randomIndex = randomHole.index;

    // 判断是否是黄金地鼠
    const isGolden = Math.random() < settings.goldenChance;
    const moleType = isGolden ? 'golden' : 'normal';

    const duration = Math.max(settings.duration - (this.data.level - 1) * 30, 200);

    // 更新洞口状态
    const updatedHoles = [...this.data.holes];
    updatedHoles[randomIndex] = {
      ...updatedHoles[randomIndex],
      isVisible: true,
      moleType: moleType,
      hit: false
    };

    this.setData({ holes: updatedHoles });

    // 设置定时器隐藏地鼠
    const timer = setTimeout(() => {
      if (this.data.holes[randomIndex].isVisible && !this.data.holes[randomIndex].hit) {
        this.handleMiss(randomIndex);
      }
    }, duration);

    // 保存timer
    updatedHoles[randomIndex].timer = timer;
    this.setData({ holes: updatedHoles });
  },

  /**
   * 处理未击中
   */
  handleMiss: function(index) {
    if (!this.data.gameStarted || this.data.gamePaused || this.data.gameOver) return;

    const updatedHoles = [...this.data.holes];
    updatedHoles[index] = {
      ...updatedHoles[index],
      isVisible: false,
      hit: false
    };

    // 重置连击
    const newCombo = 0;
    this.setData({
      holes: updatedHoles,
      combo: newCombo,
      misses: this.data.misses + 1
    });

    // 清除连击定时器
    if (this.comboTimer) {
      clearTimeout(this.comboTimer);
      this.comboTimer = null;
    }
  },

  /**
   * 点击地鼠（打地鼠）
   */
  hitMole: function(e) {
    const index = parseInt(e.currentTarget.dataset.index);
    const hole = this.data.holes[index];

    if (!hole.isVisible || hole.hit || !this.data.gameStarted || this.data.gamePaused || this.data.gameOver) {
      return;
    }

    // 获取点击位置用于特效
    const touch = e.detail || {};
    const x = touch.x || 0;
    const y = touch.y || 0;

    // 计算得分
    const baseScore = hole.moleType === 'golden' ? 30 : 10;
    const levelBonus = this.data.level * 2;
    const comboMultiplier = Math.min(this.data.combo + 1, 10);
    const comboBonus = Math.floor((this.data.combo + 1) / 3) * 5;
    const totalScore = baseScore + levelBonus + comboBonus;

    // 更新连击
    const newCombo = this.data.combo + 1;

    // 更新洞口状态
    const updatedHoles = [...this.data.holes];
    updatedHoles[index] = {
      ...updatedHoles[index],
      isVisible: true,
      hit: true
    };

    // 显示击中特效
    this.setData({
      holes: updatedHoles,
      score: this.data.score + totalScore,
      combo: newCombo,
      comboBonus: comboBonus,
      hits: this.data.hits + 1,
      showHitEffect: true,
      hitEffectX: x,
      hitEffectY: y,
      lastHitScore: totalScore
    });

    // 震动反馈
    this.playVibrate(hole.moleType === 'golden' ? 'heavy' : 'medium');

    // 重置击中特效
    setTimeout(() => {
      this.setData({
        showHitEffect: false
      });
    }, 500);

    // 延迟隐藏被击中的地鼠
    setTimeout(() => {
      const newHoles = [...this.data.holes];
      newHoles[index] = {
        ...newHoles[index],
        isVisible: false,
        hit: false,
        moleType: 'normal'
      };
      this.setData({ holes: newHoles });
    }, 200);

    // 连击定时器
    if (this.comboTimer) {
      clearTimeout(this.comboTimer);
    }
    this.comboTimer = setTimeout(() => {
      this.setData({
        combo: 0,
        comboBonus: 0
      });
    }, 2000);
  },

  /**
   * 暂停游戏
   */
  pauseGame: function() {
    this.setData({
      gamePaused: true
    });
    this.playVibrate('light');
  },

  /**
   * 继续游戏
   */
  resumeGame: function() {
    this.setData({
      gamePaused: false
    });
    this.playVibrate('light');
  },

  /**
   * 结束游戏
   */
  endGame: function() {
    clearInterval(this.countdownTimer);
    clearTimeout(this.moleInterval);

    // 更新统计数据
    const isNewRecord = this.data.score > this.data.highScore;
    const newHighScore = isNewRecord ? this.data.score : this.data.highScore;
    const newMaxCombo = Math.max(this.data.maxCombo, this.data.combo);

    // 检查成就
    const achievements = this.checkAchievements();

    this.setData({
      gameStarted: false,
      gamePaused: false,
      gameOver: true,
      finalScore: this.data.score,
      finalLevel: this.data.level,
      maxComboReached: this.data.combo,
      hits: this.data.hits,
      achievements: achievements,
      isNewRecord: isNewRecord,
      totalGames: this.data.totalGames + 1,
      highScore: newHighScore,
      totalHits: this.data.totalHits + this.data.hits,
      maxCombo: newMaxCombo
    });

    this.saveGameStats();
    this.playVibrate('heavy');
  },

  /**
   * 检查成就
   */
  checkAchievements: function() {
    const achievements = [];
    const { score, hits, combo, level } = this.data;

    if (score >= 1000) {
      achievements.push({ icon: '🏆', name: '千分达人' });
    }
    if (score >= 500) {
      achievements.push({ icon: '⭐', name: '高分选手' });
    }
    if (hits >= 50) {
      achievements.push({ icon: '🎯', name: '神射手' });
    }
    if (combo >= 10) {
      achievements.push({ icon: '🔥', name: '连击大师' });
    }
    if (level >= 6) {
      achievements.push({ icon: '👑', name: '挑战者' });
    }
    if (this.data.selectedDifficulty === 'extreme' && score >= 300) {
      achievements.push({ icon: '💀', name: '地狱征服者' });
    }

    return achievements;
  },

  /**
   * 震动反馈
   */
  playVibrate: function(type) {
    try {
      if (type === 'light') {
        wx.vibrateShort({ type: 'light' });
      } else if (type === 'medium') {
        wx.vibrateShort({ type: 'medium' });
      } else if (type === 'heavy') {
        wx.vibrateShort({ type: 'heavy' });
      }
    } catch (e) {
      console.log('震动失败', e);
    }
  },

  /**
   * 重置游戏
   */
  resetGame: function() {
    // 清理定时器
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    if (this.moleInterval) {
      clearTimeout(this.moleInterval);
    }
    if (this.comboTimer) {
      clearTimeout(this.comboTimer);
    }

    // 清理洞口定时器
    this.data.holes.forEach(hole => {
      if (hole.timer) {
        clearTimeout(hole.timer);
      }
    });

    const settings = this.data.difficultySettings[this.data.selectedDifficulty];

    // 重置数据（保留gameStarted状态，由startGame设置）
    this.setData({
      score: 0,
      timeLeft: settings.time,
      level: 1,
      combo: 0,
      comboBonus: 0,
      hits: 0,
      misses: 0,
      holes: Array(9).fill(null).map(() => ({
        isVisible: false,
        moleType: 'normal',
        hit: false,
        timer: null
      })),
      gamePaused: false,
      gameOver: false,
      showHitEffect: false,
      achievements: [],
      isNewRecord: false
    });
  },

  /**
   * 分享功能
   */
  onShareAppMessage: function() {
    return {
      title: `我在打地鼠游戏中获得了${this.data.score}分！快来挑战吧！`,
      path: '/pages/index/index',
      imageUrl: ''
    };
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload: function() {
    // 清理定时器
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }
    if (this.moleInterval) {
      clearTimeout(this.moleInterval);
    }
    if (this.comboTimer) {
      clearTimeout(this.comboTimer);
    }
  }
})
