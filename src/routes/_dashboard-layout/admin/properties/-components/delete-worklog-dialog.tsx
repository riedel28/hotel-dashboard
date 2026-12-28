import { Trans, useLingui } from '@lingui/react/macro';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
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
      await queryClient.cancelQueries({ queryKey: worklogsKey });
      const previous = queryClient.getQueryData<Worklog[]>(worklogsKey);
      queryClient.setQueryData<Worklog[]>(worklogsKey, (entries) =>
        entries?.filter((entry) => entry.id !== worklog.id)
      );
      onOpenChange(false);
      return { previous };
    },
    onSuccess: () => {
      toast.success(t`Entry was deleted`);
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(worklogsKey, context.previous);
      }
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
          <Button
            variant="destructive"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && (
              <Loader2Icon className="animate-spin" />
            )}
            <Trans>Delete</Trans>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
