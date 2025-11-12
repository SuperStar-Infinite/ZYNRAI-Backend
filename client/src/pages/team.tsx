import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { Plus, Users, Mail, Trash2, Settings } from "lucide-react";

const inviteTeamMemberSchema = z.object({
  email: z.string().email("Invalid email address"),
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  role: z.enum(["owner", "manager", "staff"]),
});

interface TeamMember {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  created_at: string;
  updated_at: string;
}

interface Invitation {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  role: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  created_at: string;
  expires_at: string;
  invited_by: string;
}

export default function Team() {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();

  // Fetch team data
  const { data: team = [], isLoading } = useQuery<TeamMember[]>({
    queryKey: ["/api/members"],
    enabled: !!currentRestaurant?.id,
  });

  // Fetch pending invitations
  const { data: invitations = [], isLoading: isInvitationsLoading } = useQuery<Invitation[]>({
    queryKey: ["/api/invitations", currentRestaurant?.id],
    enabled: !!currentRestaurant,
  });

  const pendingInvitations = invitations.filter((inv: Invitation) => inv.status === 'pending');

  // Invite form
  const inviteForm = useForm({
    resolver: zodResolver(inviteTeamMemberSchema),
    defaultValues: {
      email: "",
      first_name: "",
      last_name: "",
      role: "manager" as const, // Default to manager role
    },
  });

  // Mutations
  const inviteMutation = useMutation({
    mutationFn: (data: z.infer<typeof inviteTeamMemberSchema>) =>
      apiRequest("POST", "/api/invitations", {
        ...data,
        restaurant_id: currentRestaurant?.id,
        invited_by: "current-user-id", // TODO: Get from auth context
        restaurantName: currentRestaurant?.name || "Restaurant",
        inviterName: "Administrator" // TODO: Get from auth context
      }),
    onSuccess: () => {
      toast({
        title: "Invitation Sent",
        description: "Team member invitation sent successfully",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/invitations"],
      });
      setShowInviteModal(false);
      inviteForm.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send invitation",
        variant: "destructive",
      });
    },
  });

  const resendInvitationMutation = useMutation({
    mutationFn: (invitationId: number) =>
      apiRequest("POST", `/api/invitations/${invitationId}/resend`, {}),
    onSuccess: () => {
      toast({
        title: "Invitation Resent",
        description: "Invitation has been resent successfully",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/invitations"],
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to resend invitation",
        variant: "destructive",
      });
    },
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: (invitationId: number) =>
      apiRequest("POST", `/api/invitations/${invitationId}/cancel`, {}),
    onSuccess: () => {
      toast({
        title: "Invitation Cancelled",
        description: "Invitation has been cancelled and removed",
      });
      // Force refresh of invitations data
      queryClient.invalidateQueries({
        queryKey: ["/api/invitations"],
      });
      queryClient.refetchQueries({
        queryKey: ["/api/invitations"],
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel invitation",
        variant: "destructive",
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: number; role: string }) =>
      apiRequest("PATCH", `/api/members/${memberId}`, { role }),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Team member role updated",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/members"],
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update role",
        variant: "destructive",
      });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: number) =>
      apiRequest("DELETE", `/api/members/${memberId}`),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Team member removed",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/members"],
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove team member",
        variant: "destructive",
      });
    },
  });

  if (!currentRestaurant) {
    return (
      <div className="flex-1 p-6 bg-gray-50">
        <Card>
          <CardContent className="p-6">
            <p className="text-center text-gray-500">
              Please select a restaurant to manage team members
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return <div className="p-6">Loading team...</div>;
  }

  return (
    <div className="flex-1 p-6 bg-gray-50 overflow-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Team Management</h1>
            <p className="text-gray-600">
              Manage team members for {currentRestaurant.name}
            </p>
          </div>
          <Button onClick={() => setShowInviteModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Invite Member
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Team Members</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{team.length}</div>
              <p className="text-xs text-muted-foreground">
                {team.length} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Invites</CardTitle>
              <Mail className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {pendingInvitations.length}
              </div>
              <p className="text-xs text-muted-foreground">Awaiting acceptance</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Owners</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {team.filter((member) => member.role === "owner").length}
              </div>
              <p className="text-xs text-muted-foreground">Restaurant owners</p>
            </CardContent>
          </Card>
        </div>

        {/* Team Members */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              Manage roles and permissions for your restaurant team
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {team.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">No team members</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Get started by inviting team members to your restaurant.
                  </p>
                  <div className="mt-6">
                    <Button onClick={() => setShowInviteModal(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Invite your first team member
                    </Button>
                  </div>
                </div>
              ) : (
                team.map((member: TeamMember) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                    data-testid={`member-${member.id}`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium">
                          {member.first_name?.[0]}{member.last_name?.[0]}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium">
                          {member.first_name} {member.last_name}
                        </p>
                        <p className="text-sm text-gray-500">{member.email}</p>
                        <p className="text-xs text-green-600">
                          Joined {new Date(member.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Select
                        value={member.role}
                        onValueChange={(role) =>
                          updateRoleMutation.mutate({
                            memberId: member.id,
                            role,
                          })
                        }
                        data-testid={`select-role-${member.id}`}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="staff">Staff</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="owner">Owner</SelectItem>
                        </SelectContent>
                      </Select>
                      <Badge variant="default">
                        Active
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeMemberMutation.mutate(member.id)}
                        data-testid={`button-remove-${member.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Invitations Status */}
        {invitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Invitation Status</CardTitle>
              <CardDescription>
                Track the status of sent invitations
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {invitations.map((invitation: Invitation) => (
                  <div
                    key={invitation.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                    data-testid={`invitation-${invitation.id}`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-blue-50 border-2 border-blue-200 rounded-full flex items-center justify-center">
                        <Mail className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium">
                          {invitation.first_name} {invitation.last_name}
                        </p>
                        <p className="text-sm text-gray-500">{invitation.email}</p>
                        <p className="text-xs text-gray-400">
                          Sent {new Date(invitation.created_at).toLocaleDateString()}
                        </p>
                        {invitation.status === 'pending' && (
                          <p className="text-xs text-orange-600">
                            Expires {new Date(invitation.expires_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge variant="outline" className="capitalize">
                        {invitation.role}
                      </Badge>
                      <Badge 
                        variant={
                          invitation.status === 'pending' ? 'default' :
                          invitation.status === 'accepted' ? 'default' :
                          invitation.status === 'rejected' ? 'destructive' :
                          invitation.status === 'expired' ? 'secondary' : 'default'
                        }
                        className={
                          invitation.status === 'pending' ? 'bg-orange-100 text-orange-800 border-orange-300' :
                          invitation.status === 'accepted' ? 'bg-green-100 text-green-800 border-green-300' :
                          invitation.status === 'rejected' ? 'bg-red-100 text-red-800 border-red-300' :
                          invitation.status === 'expired' ? 'bg-gray-100 text-gray-800 border-gray-300' : ''
                        }
                        data-testid={`status-${invitation.id}`}
                      >
                        {invitation.status === 'pending' && '⏳ Pending'}
                        {invitation.status === 'accepted' && '✅ Accepted'}
                        {invitation.status === 'rejected' && '❌ Rejected'}
                        {invitation.status === 'expired' && '⌛ Expired'}
                      </Badge>
                      {invitation.status === 'pending' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resendInvitationMutation.mutate(invitation.id)}
                            disabled={resendInvitationMutation.isPending}
                            data-testid={`button-resend-${invitation.id}`}
                          >
                            {resendInvitationMutation.isPending ? "Resending..." : "Resend"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => cancelInvitationMutation.mutate(invitation.id)}
                            disabled={cancelInvitationMutation.isPending}
                            data-testid={`button-cancel-${invitation.id}`}
                          >
                            {cancelInvitationMutation.isPending ? "Cancelling..." : "Cancel"}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Invite Member Dialog */}
      <Dialog open={showInviteModal} onOpenChange={setShowInviteModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>
              Invite a new team member to {currentRestaurant.name}
            </DialogDescription>
          </DialogHeader>
          <Form {...inviteForm}>
            <form
              onSubmit={inviteForm.handleSubmit((data) =>
                inviteMutation.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={inviteForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="john@example.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={inviteForm.control}
                  name="first_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="John" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={inviteForm.control}
                  name="last_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Doe" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={inviteForm.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="staff">Staff</SelectItem>
                        <SelectItem value="manager">Manager</SelectItem>
                        <SelectItem value="owner">Owner</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? "Sending..." : "Send Invite"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}