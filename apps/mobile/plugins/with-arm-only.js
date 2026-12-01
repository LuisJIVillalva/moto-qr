// Compila solo para celulares ARM (armeabi-v7a y arm64-v8a). Por defecto React Native
// incluye también x86 y x86_64, que solo usan los emuladores, y el APK pesa el triple.
// Para probar en un emulador x86 hay que quitar este plugin de app.json.
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'reactNativeArchitectures';
const ARM_ONLY = 'armeabi-v7a,arm64-v8a';

module.exports = (config) =>
  withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter(
      (item) => !(item.type === 'property' && item.key === KEY),
    );
    cfg.modResults.push({ type: 'property', key: KEY, value: ARM_ONLY });
    return cfg;
  });
