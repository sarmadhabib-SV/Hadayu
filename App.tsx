import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, Text, StyleSheet } from 'react-native';
import Navigation from './src/nav';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { UISettingsProvider } from './src/ui/UISettingsProvider';

console.log('App.tsx file loaded');

export default function App() {
  console.log('App function called');

  React.useEffect(() => {
    console.log('App component mounted');
  }, []);

  try {
    console.log('Attempting to render Navigation...');
    return (
      <ErrorBoundary>
        <UISettingsProvider>
          <Navigation />
          <StatusBar style="auto" />
        </UISettingsProvider>
      </ErrorBoundary>
    );
  } catch (error) {
    console.error('Error in App render:', error);
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error in App.tsx</Text>
        <Text style={styles.errorDetail}>{String(error)}</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  errorText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#000',
  },
  errorDetail: {
    fontSize: 14,
    color: '#666',
  },
});
