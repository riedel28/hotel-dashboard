import { Trans, useLingui } from '@lingui/react/macro';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  deleteWorklog,
  type Worklog,
  worklogsQueryOptions
} from '@/api/worklogs';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { optimisticUpdate } from '@/lib/optimistic';

interface DeleteWorklogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  worklog: Worklog;
  authorName: string;
}

export function DeleteWorklogDialog({
  open,
  onOpenChange,
  worklog,
  authorName
}: DeleteWorklogDialogProps) {
  const { t } = useLingui();
  const queryClient = useQueryClient();

  const { queryKey: worklogsKey } = worklogsQueryOptions(worklog.property_id);

  const deleteMutation = useMutation({
    mutationFn: () => deleteWorklog(worklog.property_id, worklog.id),
    onMutate: async () => {
      const rollback = await optimisticUpdate(
        queryClient,
        worklogsKey,
        (entries) => entries.filter((entry) => entry.id !== worklog.id)
      );
      onOpenChange(false);
      return rollback;
    },
    onSuccess: () => {
      toast.success(t`Entry was deleted`);
    },
    onError: (_error, _variables, context) => {
      context?.rollback();
      toast.error(t`Failed to delete entry. Please try again.`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: worklogsKey })
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            <Trans>Delete entry?</Trans>
          </AlertDialogTitle>
          <AlertDialogDescription>
            <Trans>
              This will permanently delete the entry by{' '}
              <span className="font-semibold text-foreground">
                {authorName}
              </span>
              . This action cannot be undone.
            </Trans>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Trans>Cancel</Trans>
          </AlertDialogCancel>
          <Button variant="destructive" onClick={() => deleteMutation.mutate()}>
            <Trans>Delete</Trans>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
