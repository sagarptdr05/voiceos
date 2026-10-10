import { Compass } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/primitives';
import { useRouter } from '../store/Router';

export default function NotFound() {
  const { navigate, path } = useRouter();
  return (
    <EmptyState
      icon={<Compass className="size-5" />}
      title="This page doesn't exist"
      description={<>Nothing is routed at <code className="font-mono text-fg">{path}</code>. Try a command like “go to projects”.</>}
      action={
        <Button variant="primary" onClick={() => navigate('/')}>
          Back to Command Center
        </Button>
      }
      className="py-24"
    />
  );
}
