// Names Claude can use, mapped to Samsung remote key codes.
export const KEYS = {
  up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER',
  back: 'KEY_RETURN', exit: 'KEY_EXIT', home: 'KEY_HOME', menu: 'KEY_MENU', tools: 'KEY_TOOLS',
  info: 'KEY_INFO', guide: 'KEY_GUIDE', source: 'KEY_SOURCE',
  hdmi: 'KEY_HDMI', hdmi1: 'KEY_HDMI1', hdmi2: 'KEY_HDMI2', hdmi3: 'KEY_HDMI3', hdmi4: 'KEY_HDMI4', tv: 'KEY_TV',
  play: 'KEY_PLAY', pause: 'KEY_PAUSE', stop: 'KEY_STOP', rewind: 'KEY_REWIND', fast_forward: 'KEY_FF',
  volume_up: 'KEY_VOLUP', volume_down: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
  channel_up: 'KEY_CHUP', channel_down: 'KEY_CHDOWN', channel_list: 'KEY_CH_LIST',
  red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_BLUE',
  0: 'KEY_0', 1: 'KEY_1', 2: 'KEY_2', 3: 'KEY_3', 4: 'KEY_4', 5: 'KEY_5', 6: 'KEY_6', 7: 'KEY_7', 8: 'KEY_8', 9: 'KEY_9',
};

// Many TVs won't list their apps, so these are probed one by one. IDs vary by model year; the TV says which exist.
export const KNOWN_APPS = {
  Netflix: ['3201907018807', '11101200001'],
  YouTube: ['111299001912'],
  'Prime Video': ['3201910019365', '3201512006785'],
  'Disney+': ['3201901017640'],
  'Apple TV': ['3201807016597'],
  Spotify: ['3201606009684'],
  'BBC iPlayer': ['3201602007865'],
  Plex: ['3201512006963'],
  'Web browser': ['org.tizen.browser', '3202010022079'],
};
