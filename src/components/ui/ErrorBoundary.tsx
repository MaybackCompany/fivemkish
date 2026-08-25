'use client';

import { Component, type ReactNode } from 'react';
import { RouteRecoveryScreen } from '@/components/ui/RouteRecoveryScreen';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return <RouteRecoveryScreen kind="error" embedded onRetry={() => this.setState({ hasError: false, error: null })} />;
  }
}
