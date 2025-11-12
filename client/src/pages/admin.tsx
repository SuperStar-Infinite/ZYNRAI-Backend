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
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Users, Settings, UserCheck, UserX } from "lucide-react";
import { SupabaseSync } from "@/components/SupabaseSync";

const createUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  role: z.enum(["admin", "manager"]), // admin = System Administrator, manager = Restaurant Staff
});

// TypeScript interfaces for API responses
interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

interface Restaurant {
  id: string;
  name: string;
  vapi_phone_id: string;
  created_at: string;
}

interface UserAccess {
  id: number;
  user_id: string;
  restaurant_id: string;
  role: string;
  permissions: any;
  user?: {
    email: string;
    first_name: string;
    last_name: string;
  };
  restaurant?: {
    name: string;
  };
}

const inviteUserSchema = z.object({
  user_id: z.string().min(1, "Please select a user"),
  restaurant_id: z.string().min(1, "Please select a restaurant"),
  role: z.enum(["owner", "manager"]), // owner = Restaurant Owner, manager = Restaurant Manager
});

export default function Admin() {
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showInviteUser, setShowInviteUser] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch data from Supabase-integrated endpoints (with fallback to local)
  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/supabase/users"],
  });

  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery<Restaurant[]>({
    queryKey: ["/api/restaurants"],
  });

  const { data: userAccess = [], isLoading: accessLoading } = useQuery<UserAccess[]>({
    queryKey: ["/api/admin/supabase/user-access"],
  });

  // Create user form
  const createUserForm = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: "",
      first_name: "",
      last_name: "",
      role: "manager" as const,
    },
  });

  // Invite user form
  const inviteUserForm = useForm({
    resolver: zodResolver(inviteUserSchema),
    defaultValues: {
      user_id: "",
      restaurant_id: "",
      role: "manager" as const,
    },
  });

  // Mutations (using Supabase-integrated endpoints)
  const createUserMutation = useMutation({
    mutationFn: (data: z.infer<typeof createUserSchema>) =>
      apiRequest("POST", "/api/admin/supabase/users", data),
    onSuccess: () => {
      toast({ title: "Success", description: "User created successfully in Supabase" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/supabase/users"] });
      setShowCreateUser(false);
      createUserForm.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create user in Supabase",
        variant: "destructive",
      });
    },
  });

  const inviteUserMutation = useMutation({
    mutationFn: (data: z.infer<typeof inviteUserSchema>) =>
      apiRequest("POST", "/api/admin/supabase/user-access", data),
    onSuccess: () => {
      toast({ title: "Success", description: "User access granted successfully in Supabase" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/supabase/user-access"] });
      setShowInviteUser(false);
      inviteUserForm.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to grant user access in Supabase",
        variant: "destructive",
      });
    },
  });

  const toggleUserMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      apiRequest("PATCH", `/api/admin/supabase/users/${userId}/toggle`, { is_active: isActive }),
    onSuccess: () => {
      toast({ title: "Success", description: "User status updated in Supabase" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/supabase/users"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update user status in Supabase",
        variant: "destructive",
      });
    },
  });

  const revokeAccessMutation = useMutation({
    mutationFn: (accessId: number) =>
      apiRequest("DELETE", `/api/admin/supabase/user-access/${accessId}`),
    onSuccess: () => {
      toast({ title: "Success", description: "Access revoked successfully in Supabase" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/supabase/user-access"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to revoke access in Supabase",
        variant: "destructive",
      });
    },
  });

  if (usersLoading || restaurantsLoading || accessLoading) {
    return <div className="p-6">Loading admin dashboard...</div>;
  }

  return (
    <div className="flex-1 p-6 bg-gray-50 overflow-auto">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">System Administrator Dashboard</h1>
            <p className="text-gray-600">Full system access - manage all users and restaurants across the platform</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setShowCreateUser(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create User
            </Button>
            <Button variant="outline" onClick={() => setShowInviteUser(true)}>
              <UserCheck className="w-4 h-4 mr-2" />
              Invite to Restaurant
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.length}</div>
              <p className="text-xs text-muted-foreground">
                {users.filter((u: any) => u.is_active).length} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Restaurants</CardTitle>
              <Settings className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{restaurants.length}</div>
              <p className="text-xs text-muted-foreground">Total restaurants</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Access Grants</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{userAccess.length}</div>
              <p className="text-xs text-muted-foreground">Total permissions</p>
            </CardContent>
          </Card>
        </div>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Users</CardTitle>
            <CardDescription>Manage user accounts and their status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {users.map((user: any) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium">
                        {user.first_name?.[0]}{user.last_name?.[0]}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">
                        {user.first_name} {user.last_name}
                      </p>
                      <p className="text-sm text-gray-500">{user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                      {user.role}
                    </Badge>
                    <Badge variant={user.is_active ? "default" : "destructive"}>
                      {user.is_active ? "Active" : "Inactive"}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        toggleUserMutation.mutate({
                          userId: user.id,
                          isActive: !user.is_active,
                        })
                      }
                    >
                      {user.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Supabase Integration */}
        <SupabaseSync 
          restaurantId="rothschilds_main" 
          onSyncComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/restaurants"] });
            toast({
              title: "Data Refreshed",
              description: "Restaurant data has been updated"
            });
          }}
        />

        {/* Restaurant Access Table */}
        <Card>
          <CardHeader>
            <CardTitle>Restaurant Access</CardTitle>
            <CardDescription>User permissions for each restaurant</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {userAccess.map((access: any) => (
                <div
                  key={access.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center space-x-4">
                    <div>
                      <p className="font-medium">
                        {access.user_first_name} {access.user_last_name}
                      </p>
                      <p className="text-sm text-gray-500">{access.user_email}</p>
                    </div>
                    <div>
                      <p className="font-medium">{access.restaurant_name}</p>
                      <p className="text-sm text-gray-500">Restaurant access</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge>{access.role}</Badge>
                    <Badge variant={access.accepted_at ? "default" : "secondary"}>
                      {access.accepted_at ? "Accepted" : "Pending"}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => revokeAccessMutation.mutate(access.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create User Dialog */}
      <Dialog open={showCreateUser} onOpenChange={setShowCreateUser}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
            <DialogDescription>
              Add a new user to the system
            </DialogDescription>
          </DialogHeader>
          <Form {...createUserForm}>
            <form
              onSubmit={createUserForm.handleSubmit((data) =>
                createUserMutation.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={createUserForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={createUserForm.control}
                  name="first_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createUserForm.control}
                  name="last_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={createUserForm.control}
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
                        <SelectItem value="admin">Admin</SelectItem>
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
                  onClick={() => setShowCreateUser(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createUserMutation.isPending}>
                  {createUserMutation.isPending ? "Creating..." : "Create User"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Invite User Dialog */}
      <Dialog open={showInviteUser} onOpenChange={setShowInviteUser}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User to Restaurant</DialogTitle>
            <DialogDescription>
              Grant restaurant access to an existing user
            </DialogDescription>
          </DialogHeader>
          <Form {...inviteUserForm}>
            <form
              onSubmit={inviteUserForm.handleSubmit((data) =>
                inviteUserMutation.mutate(data)
              )}
              className="space-y-4"
            >
              <FormField
                control={inviteUserForm.control}
                name="user_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>User</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select user" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {users.map((user: any) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.first_name} {user.last_name} ({user.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={inviteUserForm.control}
                name="restaurant_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Restaurant</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select restaurant" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {restaurants.map((restaurant: any) => (
                          <SelectItem key={restaurant.id} value={restaurant.id}>
                            {restaurant.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={inviteUserForm.control}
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
                  onClick={() => setShowInviteUser(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={inviteUserMutation.isPending}>
                  {inviteUserMutation.isPending ? "Inviting..." : "Send Invite"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}