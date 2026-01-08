import { registerRootComponent } from 'expo';

console.log('index.ts loaded, importing App...');

import App from './App';

console.log('App imported, registering root component...');

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
try {
  registerRootComponent(App);
  console.log('Root component registered successfully');
} catch (error) {
  console.error('Error registering root component:', error);
}
