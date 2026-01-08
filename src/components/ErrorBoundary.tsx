import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useTheme } from '../ui/useTheme';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundaryClass extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorView error={this.state.error} />;
    }

    return this.props.children;
  }
}

const ErrorView: React.FC<{ error: Error | null }> = ({ error }) => {
  const theme = useTheme();
  
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg }}>
        <Text style={{ 
          fontSize: theme.fontSize.xl, 
          fontWeight: '600', 
          color: theme.colors.text, 
          marginBottom: theme.spacing.md 
        }}>
          Something went wrong
        </Text>
        <Text style={{ 
          fontSize: theme.fontSize.md, 
          color: theme.colors.subtext, 
          marginBottom: theme.spacing.md 
        }}>
          {error?.message || 'Unknown error'}
        </Text>
        <Text style={{ 
          fontSize: theme.fontSize.sm, 
          color: theme.colors.subtext, 
          fontFamily: 'monospace' 
        }}>
          {error?.stack || ''}
        </Text>
      </ScrollView>
    </View>
  );
};

export const ErrorBoundary: React.FC<Props> = (props) => {
  return <ErrorBoundaryClass {...props} />;
};
