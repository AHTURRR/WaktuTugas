import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/state/AuthContext';

export default function IndexRedirect() {
  const auth = useAuth();
  if (!auth.signedIn) {
    return <Redirect href="/login" />;
  }
  return <Redirect href="/(tabs)/home" />;
}
