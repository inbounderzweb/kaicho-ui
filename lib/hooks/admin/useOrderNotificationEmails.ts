import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchOrderNotificationEmails, updateOrderNotificationEmails } from "../../api/settings";
import { settingsKeys } from "../query-keys";

export function useOrderNotificationEmails() {
  return useQuery({
    queryKey: settingsKeys.notificationEmails,
    queryFn: fetchOrderNotificationEmails,
    retry: false,
  });
}

export function useUpdateOrderNotificationEmails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ccEmails: string[]) => updateOrderNotificationEmails(ccEmails),
    onSuccess: (res) => queryClient.setQueryData(settingsKeys.notificationEmails, res),
  });
}
