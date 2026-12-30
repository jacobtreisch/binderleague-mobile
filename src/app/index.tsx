import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';

export default function Index() {
  const { user, newAccount } = useAuth();
  return <Redirect href={!user ? '/sign-in' : newAccount ? '/sports?welcome=1' : '/binder'} />;
}
