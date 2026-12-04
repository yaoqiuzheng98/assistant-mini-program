export default defineAppConfig({
  pages: [
    'pages/schedule/index',
    'pages/accounts/index',
    'pages/announcement/index',
    'pages/announcement/detail/index',
    'pages/announcement/matches/index',
    'pages/account/detail/index'
  ],
  navigateToMiniProgramAppIdList: ['wxfaa08012777a431e'],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ffffff',
    navigationBarTitleText: '账号池',
    navigationBarTextStyle: 'black',
    navigationStyle: 'custom',
    backgroundColor: '#f4f7fb'
  },
  tabBar: {
    custom: true,
    color: '#8a94a6',
    selectedColor: '#0b4f9e',
    backgroundColor: '#ffffff',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/schedule/index',
        text: '日程',
        iconPath: 'assets/tabbar/schedule-normal.png',
        selectedIconPath: 'assets/tabbar/schedule-active.png'
      },
      {
        pagePath: 'pages/accounts/index',
        text: '账号池',
        iconPath: 'assets/tabbar/accounts-normal.png',
        selectedIconPath: 'assets/tabbar/accounts-active.png'
      },
      {
        pagePath: 'pages/announcement/index',
        text: '通告池',
        iconPath: 'assets/tabbar/announcement-normal.png',
        selectedIconPath: 'assets/tabbar/announcement-active.png'
      }
    ]
  }
})
