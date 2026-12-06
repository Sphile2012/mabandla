import React, { useState } from 'react';
import { prince } from '@/api/princeClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Upload,
  Video,
  Image as ImageIcon,
  X,
  Save,
  Trash2,
  Edit2,
  Plus,
  Clock,
  Eye,
  AlertCircle,
  CheckCircle,
  Megaphone,
  RotateCcw,
  Users,
  CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { format } from 'date-fns';
import AdminStats from '../components/admin/AdminStats';
import VideoRecorder from '../components/admin/VideoRecorder';
import { useAuth } from '@/lib/AuthContext';

const grades = ['Grade 10', 'Grade 11', 'Grade 12'];
const tiers = ['Standard', 'Premium'];
const topics = ['Algebra', 'Functions', 'Geometry', 'Trigonometry', 'Calculus', 'Number Patterns', 'Finance', 'Probability', 'Analytical Geometry', 'Other'];

function checkAccess(user) {
  return user?.role === 'admin';
}

export default function AdminUpload() {
  const { user, isLoadingAuth: authLoading, authError } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeTab, setActiveTab] = useState('videos');
  const [announcementDialogOpen, setAnnouncementDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    grade: '',
    tier: 'Standard',
    topic: '',
    customTopic: '',
    duration: '',
    video_url: '',
    thumbnail_url: '',
    notes_url: '',
  });
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    priority: 'normal',
  });
  const [uploading, setUploading] = useState({ video: false, thumbnail: false, notes: false });
  const queryClient = useQueryClient();

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ['admin-videos'],
    queryFn: () => prince.entities.Video.list('-created_date', 200),
    enabled: !authLoading && !authError && user?.role === 'admin',
  });

  const { data: allUsers = [], isLoading: usersLoading, error: usersError } = useQuery({
    queryKey: ['users'],
    queryFn: () => prince.admin.listUsers(),
    enabled: user?.role === 'admin',
  });

  const { data: payments = [], isLoading: paymentsLoading, error: paymentsError } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () => prince.admin.listPayments(),
    enabled: user?.role === 'admin',
  });

  const { data: announcements = [], isLoading: announcementsLoading } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => prince.entities.Announcement.list('-created_date', 100),
    enabled: user?.role === 'admin',
  });

  const { data: xpEvents = [] } = useQuery({
    queryKey: ['xp-events'],
    queryFn: () => prince.entities.XPEvent.list('-created_date', 500),
    enabled: user?.role === 'admin',
  });

  const { data: videoProgress = [] } = useQuery({
    queryKey: ['video-progress'],
    queryFn: () => prince.entities.VideoProgress.list('-created_date', 500),
    enabled: user?.role === 'admin',
  });

  const updateUserRoleMutation = useMutation({
    mutationFn: ({ id, role }) => prince.admin.updateUserRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Account role updated.');
    },
    onError: (error) => toast.error(error.message || 'Could not update account role.'),
  });

  const createVideoMutation = useMutation({
    mutationFn: async (data) => {
      await prince.functions.invoke('validateVideoUpload', {
        title: data.title,
        grade: data.grade,
        tier: data.tier
      });
      const video = await prince.entities.Video.create(data);
      try {
        const notifications = await prince.functions.invoke('sendNewVideoNotifications', { video_id: video.id });
        return { video, notifications };
      } catch (notificationError) {
        console.error('New lesson notifications could not be sent:', notificationError);
        return { video, notificationError };
      }
    },
    onSuccess: ({ notifications, notificationError }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-videos'] });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      if (notificationError) {
        toast.success('Video uploaded.');
        toast.error('The lesson was saved, but notifications could not be sent.');
      } else if (notifications?.notifications_failed) {
        toast.success(`Video uploaded. Notifications sent to ${notifications.notifications_sent} eligible learners.`);
        toast.error(`${notifications.notifications_failed} eligible learner notifications could not be sent.`);
      } else {
        toast.success(`Video uploaded. Notifications sent to ${notifications?.notifications_sent || 0} eligible learners.`);
      }
      resetForm();
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || error.message || 'Upload failed');
    },
  });

  const updateVideoMutation = useMutation({
    mutationFn: ({ id, data }) => prince.entities.Video.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-videos'] });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      toast.success('Video updated successfully!');
      resetForm();
    },
    onError: (error) => toast.error(error.message || 'Update failed'),
  });

  const deleteVideoMutation = useMutation({
    mutationFn: (id) => prince.entities.Video.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-videos'] });
      queryClient.invalidateQueries({ queryKey: ['videos'] });
      setDeleteConfirm(null);
      toast.success('Video deleted.');
    },
    onError: (error) => toast.error(error.message || 'Delete failed'),
  });

  const createAnnouncementMutation = useMutation({
    mutationFn: (data) => prince.entities.Announcement.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      toast.success('Announcement posted successfully!');
      setAnnouncementForm({ title: '', content: '', priority: 'normal' });
      setEditingAnnouncement(null);
      setAnnouncementDialogOpen(false);
    },
    onError: (error) => toast.error(error.message || 'Failed to post announcement'),
  });

  const updateAnnouncementMutation = useMutation({
    mutationFn: ({ id, data }) => prince.entities.Announcement.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      toast.success('Announcement updated successfully!');
      setAnnouncementForm({ title: '', content: '', priority: 'normal' });
      setEditingAnnouncement(null);
      setAnnouncementDialogOpen(false);
    },
    onError: (error) => toast.error(error.message || 'Failed to update announcement'),
  });

  const deleteAnnouncementMutation = useMutation({
    mutationFn: (id) => prince.entities.Announcement.update(id, { is_deleted: true, deleted_at: new Date().toISOString() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      toast.success('Announcement deleted.');
    },
    onError: (error) => toast.error(error.message || 'Failed to delete announcement'),
  });

  const restoreAnnouncementMutation = useMutation({
    mutationFn: (id) => prince.entities.Announcement.update(id, { is_deleted: false, deleted_at: null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      toast.success('Announcement restored successfully!');
    },
    onError: (error) => toast.error(error.message || 'Failed to restore announcement'),
  });

  const resetForm = () => {
    setFormData({ title: '', description: '', grade: '', tier: 'Standard', topic: '', customTopic: '', duration: '', video_url: '', thumbnail_url: '', notes_url: '' });
    setEditingVideo(null);
    setIsDialogOpen(false);
  };

  const resetAnnouncementForm = () => {
    setAnnouncementForm({ title: '', content: '', priority: 'normal' });
    setEditingAnnouncement(null);
    setAnnouncementDialogOpen(false);
  };

  const handleAnnouncementSubmit = (e) => {
    e.preventDefault();
    if (!announcementForm.title || !announcementForm.content) {
      toast.error('Please fill in title and content');
      return;
    }

    const data = {
      title: announcementForm.title,
      content: announcementForm.content,
      priority: announcementForm.priority,
      is_active: true,
    };

    if (editingAnnouncement) {
      updateAnnouncementMutation.mutate({ id: editingAnnouncement.id, data });
    } else {
      createAnnouncementMutation.mutate(data);
    }
  };

  const openEditAnnouncementDialog = (announcement) => {
    setEditingAnnouncement(announcement);
    setAnnouncementForm({
      title: announcement.title || '',
      content: announcement.content || '',
      priority: announcement.priority || 'normal',
    });
    setAnnouncementDialogOpen(true);
  };

  const handleFileUpload = async (file, type) => {
    try {
      setUploading(prev => ({ ...prev, [type]: true }));
      const maxSize = type === 'video' ? 500 * 1024 * 1024 : type === 'notes' ? 20 * 1024 * 1024 : 5 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error(`File too large. Max: ${type === 'video' ? '500MB' : type === 'notes' ? '20MB' : '5MB'}`);
        setUploading(prev => ({ ...prev, [type]: false }));
        return;
      }
      const { file_url } = await prince.integrations.Core.UploadFile({
        file,
        kind: type === 'notes' ? 'notes' : type === 'thumbnail' ? 'image' : 'video',
      });
      setFormData(prev => ({ ...prev, [`${type}_url`]: file_url }));
      toast.success(`${type === 'video' ? 'Video' : type === 'notes' ? 'Notes' : 'Thumbnail'} uploaded!`);
    } catch (error) {
      toast.error(`Upload failed: ${error.message}`);
    } finally {
      setUploading(prev => ({ ...prev, [type]: false }));
    }
  };

  const handleFileInputChange = (event, type) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) handleFileUpload(file, type);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title || !formData.grade) {
      toast.error('Please fill in required fields (title & grade)');
      return;
    }
    if (!formData.video_url && !formData.notes_url) {
      toast.error('Add a lesson video, PDF, or photo before saving.');
      return;
    }
    const finalTopic = formData.topic === 'Other' ? formData.customTopic : formData.topic;
    const submitData = { ...formData, topic: finalTopic };
    delete submitData.customTopic;

    if (editingVideo) {
      updateVideoMutation.mutate({ id: editingVideo.id, data: submitData });
    } else {
      createVideoMutation.mutate(submitData);
    }
  };

  const openEditDialog = (video) => {
    setEditingVideo(video);
    setFormData({
      title: video.title || '',
      description: video.description || '',
      grade: video.grade || '',
      tier: video.tier || 'Standard',
      topic: video.topic || '',
      customTopic: '',
      duration: video.duration || '',
      video_url: video.video_url || '',
      thumbnail_url: video.thumbnail_url || '',
      notes_url: video.notes_url || '',
    });
    setIsDialogOpen(true);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center px-4">
        <p role="status" className="text-slate-500">Checking administrator access...</p>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center px-4">
        <p role="alert" className="text-center text-slate-600">
          Could not verify administrator access. Please refresh and try again.
        </p>
      </div>
    );
  }

  if (!checkAccess(user)) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-md">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-3">Access Denied</h2>
          <p className="text-slate-500">Only admins can upload and manage video lessons.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-violet-600 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
                {activeTab === 'videos' ? (
                  <Video className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                ) : activeTab === 'payments' ? (
                  <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                ) : (
                  <Megaphone className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                )}
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-800">
                  {activeTab === 'videos' ? 'Video Management' : activeTab === 'announcements' ? 'Announcements' : activeTab === 'payments' ? 'Payments' : 'User Roles'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500">
                  {activeTab === 'videos'
                    ? `${videos.length} lessons uploaded`
                    : activeTab === 'announcements' ? `${announcements.length} announcements` : activeTab === 'payments' ? `${payments.length} transactions` : `${allUsers.length} accounts`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 justify-end">
              <Button
                variant={activeTab === 'videos' ? 'default' : 'outline'}
                onClick={() => setActiveTab('videos')}
                className="text-sm"
                size="sm"
              >
                <Video className="w-4 h-4 mr-1.5" />
                Videos
              </Button>
              <Button
                variant={activeTab === 'announcements' ? 'default' : 'outline'}
                onClick={() => setActiveTab('announcements')}
                className="text-sm"
                size="sm"
              >
                <Megaphone className="w-4 h-4 mr-1.5" />
                Announcements
              </Button>
              <Button
                variant={activeTab === 'users' ? 'default' : 'outline'}
                onClick={() => setActiveTab('users')}
                className="text-sm"
                size="sm"
              >
                <Users className="w-4 h-4 mr-1.5" />
                Users
              </Button>
              <Button
                variant={activeTab === 'payments' ? 'default' : 'outline'}
                onClick={() => setActiveTab('payments')}
                className="text-sm"
                size="sm"
              >
                <CreditCard className="w-4 h-4 mr-1.5" />
                Payments
              </Button>
              {activeTab === 'videos' && (
                <Button
                  onClick={() => { resetForm(); setIsDialogOpen(true); }}
                  className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-sm"
                  size="sm"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  <span className="hidden sm:inline">Upload Video</span>
                  <span className="sm:hidden">Upload</span>
                </Button>
              )}
              {activeTab === 'announcements' && (
                <Button
                  onClick={() => { resetAnnouncementForm(); setAnnouncementDialogOpen(true); }}
                  className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-sm"
                  size="sm"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  <span className="hidden sm:inline">New Announcement</span>
                  <span className="sm:hidden">New</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Stats */}
        <AdminStats videos={videos} users={allUsers} xpEvents={xpEvents} videoProgress={videoProgress} />

        {/* Video List */}
        {activeTab === 'videos' && (
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">All Videos</h2>
            </div>

            {isLoading ? (
              <div className="p-8 text-center text-slate-400">Loading videos...</div>
            ) : videos.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                No videos uploaded yet. Click "Upload" to get started.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {videos.map((video) => (
                  <div key={video.id} className="flex items-center gap-3 px-4 sm:px-6 py-4 hover:bg-slate-50 transition-colors">
                    {/* Thumbnail */}
                    <div className="w-14 h-10 sm:w-20 sm:h-12 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                      {video.thumbnail_url ? (
                        <img src={video.thumbnail_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="w-4 h-4 text-slate-400" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 flex-wrap">
                        <p className="font-medium text-slate-800 text-sm truncate max-w-[160px] sm:max-w-xs">{video.title}</p>
                        {video.video_url && <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="secondary" className="text-xs py-0">{video.grade}</Badge>
                        <Badge variant="outline" className="text-xs py-0">{video.tier}</Badge>
                        {video.topic && <span className="text-xs text-slate-400 hidden sm:inline">{video.topic}</span>}
                      </div>
                    </div>

                    {/* Stats - hidden on small mobile */}
                    <div className="hidden md:flex items-center gap-4 text-xs text-slate-400 flex-shrink-0">
                      <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" />{video.views || 0}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{video.duration || '--'}</span>
                      <span>{format(new Date(video.created_date), 'MMM d, yy')}</span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(video)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => setDeleteConfirm(video)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* User Roles */}
        {activeTab === 'users' && (
          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
            <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
              <h2 className="font-semibold text-slate-800">Account roles</h2>
              <p className="mt-1 text-sm text-slate-500">Review email confirmation and assign student, teacher, or administrator access.</p>
            </div>
            {usersError ? (
              <p role="alert" className="p-6 text-center text-sm text-red-700">{usersError.message || 'Could not load user accounts.'}</p>
            ) : usersLoading ? (
              <div className="p-8 text-center text-slate-400">Loading user accounts...</div>
            ) : allUsers.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No user accounts found.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {allUsers.map((account) => (
                  <div key={account.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">{account.full_name || 'Unnamed account'}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {account.grade && <span>{account.grade}</span>}
                        <Badge variant={account.email_verified ? 'outline' : 'secondary'} className="text-xs">
                          {account.email_verified ? 'Email confirmed' : 'Email pending'}
                        </Badge>
                      </div>
                    </div>
                    <Select
                      value={account.role || 'student'}
                      onValueChange={(role) => updateUserRoleMutation.mutate({ id: account.id, role })}
                      disabled={updateUserRoleMutation.isPending || account.id === user?.id}
                    >
                      <SelectTrigger className="w-full sm:w-44" aria-label={`Role for ${account.full_name || 'unnamed account'}`}>
                        <SelectValue placeholder="Choose a role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student">Student</SelectItem>
                        <SelectItem value="teacher">Teacher</SelectItem>
                        <SelectItem value="admin">Administrator</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Payments */}
        {activeTab === 'payments' && (
          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
            <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
              <h2 className="font-semibold text-slate-800">PayFast transactions</h2>
              <p className="mt-1 text-sm text-slate-500">Successful, pending, failed and cancelled ITN records.</p>
            </div>
            {paymentsError ? (
              <p role="alert" className="p-6 text-center text-sm text-red-700">{paymentsError.message || 'Could not load payments.'}</p>
            ) : paymentsLoading ? (
              <div className="p-8 text-center text-slate-400">Loading transactions...</div>
            ) : payments.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No payment transactions found.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((payment) => (
                  <div key={payment.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800">
                        {payment.grade || 'Unknown grade'} · {payment.tier || 'Unknown plan'}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">PayFast: {payment.pf_payment_id}</p>
                      {payment.m_payment_id && (
                        <p className="mt-1 truncate text-xs text-slate-400">Reference: {payment.m_payment_id}</p>
                      )}
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-slate-800">R{Number(payment.amount || 0).toFixed(2)}</p>
                      <p className="text-xs text-slate-400">{format(new Date(payment.created_at), 'MMM d, yyyy HH:mm')}</p>
                    </div>
                    <Badge
                      variant={payment.status === 'COMPLETE' ? 'outline' : 'secondary'}
                      className={payment.status === 'COMPLETE' ? 'border-green-300 text-green-700' : ''}
                    >
                      {payment.status || 'PENDING'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Announcements List */}
        {activeTab === 'announcements' && (
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">All Announcements</h2>
            </div>

            {announcementsLoading ? (
              <div className="p-8 text-center text-slate-400">Loading announcements...</div>
            ) : announcements.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                No announcements yet. Click "New Announcement" to create one.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {announcements.map((announcement) => (
                  <div key={announcement.id} className={`flex items-start gap-3 px-4 sm:px-6 py-4 transition-colors ${announcement.is_deleted ? 'bg-red-50 opacity-60' : 'hover:bg-slate-50'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 flex-wrap">
                        <p className={`font-medium text-sm truncate max-w-[200px] sm:max-w-md ${announcement.is_deleted ? 'text-slate-500 line-through' : 'text-slate-800'}`}>
                          {announcement.title}
                        </p>
                        <Badge
                          variant={announcement.priority === 'urgent' ? 'destructive' : announcement.priority === 'important' ? 'default' : 'secondary'}
                          className="text-xs py-0"
                        >
                          {announcement.priority}
                        </Badge>
                        {announcement.is_active && !announcement.is_deleted && (
                          <Badge variant="outline" className="text-xs py-0 text-green-600 border-green-600">Active</Badge>
                        )}
                        {announcement.is_deleted && (
                          <Badge variant="outline" className="text-xs py-0 text-red-600 border-red-600">Deleted</Badge>
                        )}
                      </div>
                      <p className={`text-xs mt-1 line-clamp-2 ${announcement.is_deleted ? 'text-slate-400' : 'text-slate-600'}`}>
                        {announcement.content}
                      </p>
                      <p className="text-xs text-slate-400 mt-2">
                        {format(new Date(announcement.created_date), 'MMM d, yyyy HH:mm')}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!announcement.is_deleted && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditAnnouncementDialog(announcement)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                      )}
                      {announcement.is_deleted ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                          onClick={() => restoreAnnouncementMutation.mutate(announcement.id)}
                          disabled={restoreAnnouncementMutation.isPending}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => deleteAnnouncementMutation.mutate(announcement.id)}
                          disabled={deleteAnnouncementMutation.isPending}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Video?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 mb-4">
            Are you sure you want to delete <strong>"{deleteConfirm?.title}"</strong>? This cannot be undone.
          </p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={deleteVideoMutation.isPending}
              onClick={() => deleteVideoMutation.mutate(deleteConfirm.id)}
            >
              {deleteVideoMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) resetForm(); setIsDialogOpen(open); }}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingVideo ? 'Edit Video' : 'Upload New Video'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Introduction to Quadratic Equations"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label>Grade *</Label>
                <Select value={formData.grade} onValueChange={(v) => setFormData(prev => ({ ...prev, grade: v }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select grade" /></SelectTrigger>
                  <SelectContent>{grades.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              <div>
                <Label>Tier *</Label>
                <Select value={formData.tier} onValueChange={(v) => setFormData(prev => ({ ...prev, tier: v }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>{tiers.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              <div>
                <Label>Topic</Label>
                <Select value={formData.topic} onValueChange={(v) => setFormData(prev => ({ ...prev, topic: v }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select topic" /></SelectTrigger>
                  <SelectContent>{topics.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
                {formData.topic === 'Other' && (
                  <Input
                    value={formData.customTopic}
                    onChange={(e) => setFormData(prev => ({ ...prev, customTopic: e.target.value }))}
                    placeholder="Enter custom topic"
                    className="mt-2"
                  />
                )}
              </div>

              <div>
                <Label htmlFor="duration">Duration (e.g. 15:30)</Label>
                <Input
                  id="duration"
                  value={formData.duration}
                  onChange={(e) => setFormData(prev => ({ ...prev, duration: e.target.value }))}
                  placeholder="15:30"
                  className="mt-1.5"
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="What students will learn in this lesson..."
                  className="mt-1.5 min-h-[80px]"
                />
              </div>

              {/* Video Upload */}
              <div className="sm:col-span-2">
                <Label htmlFor="video-url">Video URL</Label>
                <Input
                  id="video-url"
                  value={formData.video_url || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, video_url: e.target.value }))}
                  placeholder="Paste a video URL or upload a file below"
                  className="mt-1.5"
                />
                <p className="text-xs text-slate-500 mt-1">Use an external/hosted video URL, or upload a video file below.</p>
              </div>

              <div className="sm:col-span-2">
                <Label>Video File Upload</Label>
                <p className="mb-2 text-xs text-slate-500">Each lesson needs a video, PDF, or photo. You can upload from any device or record a video with its camera and microphone.</p>
                <div className="mt-1.5 border-2 border-dashed border-slate-200 rounded-xl p-5 text-center hover:border-violet-300 transition-colors">
                  {uploading.video ? (
                    <div className="flex items-center justify-center gap-3">
                      <Upload className="w-5 h-5 text-violet-500 animate-pulse" />
                      <span className="text-sm text-slate-600">Uploading... please wait</span>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        className="hidden"
                        onChange={(e) => handleFileInputChange(e, 'video')}
                        disabled={uploading.video}
                      />
                      <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600">Choose a video from this device (MP4, WEBM, or MOV; max 500MB)</p>
                      {formData.video_url && <p className="text-xs text-green-600 mt-1">A video URL is currently set. Uploading will replace it.</p>}
                    </label>
                  )}
                </div>
                <div className="mt-3">
                  <VideoRecorder
                    disabled={uploading.video || createVideoMutation.isPending || updateVideoMutation.isPending}
                    onRecording={(file) => handleFileUpload(file, 'video')}
                  />
                </div>
              </div>

              {/* Thumbnail Upload */}
              <div className="sm:col-span-2">
                <Label>Thumbnail Image</Label>
                <div className="mt-1.5 border-2 border-dashed border-slate-200 rounded-xl p-5 text-center hover:border-violet-300 transition-colors">
                  {formData.thumbnail_url ? (
                    <div className="flex items-center justify-center gap-3">
                      <img src={formData.thumbnail_url} alt="" className="h-14 rounded" />
                      <Button type="button" variant="ghost" size="sm" onClick={() => setFormData(prev => ({ ...prev, thumbnail_url: '' }))}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => handleFileInputChange(e, 'thumbnail')} disabled={uploading.thumbnail} />
                      <ImageIcon className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600">{uploading.thumbnail ? 'Uploading...' : 'Click to upload thumbnail (max 5MB)'}</p>
                    </label>
                  )}
                </div>
              </div>

              {/* Notes Upload */}
              <div className="sm:col-span-2">
                <Label>Lesson Notes or Worked Examples (PDF or photo)</Label>
                <div className="mt-1.5 border-2 border-dashed border-slate-200 rounded-xl p-5 text-center hover:border-violet-300 transition-colors">
                  {formData.notes_url ? (
                    <div className="flex items-center justify-center gap-3">
                      <span className="text-sm font-medium text-violet-700">Lesson file uploaded (private, access-controlled)</span>
                      <Button type="button" variant="ghost" size="sm" aria-label="Remove notes" onClick={() => setFormData(prev => ({ ...prev, notes_url: '' }))}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <input
                        type="file"
                        accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
                        className="hidden"
                        onChange={(e) => handleFileInputChange(e, 'notes')}
                        disabled={uploading.notes}
                      />
                      <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600">{uploading.notes ? 'Uploading...' : 'Upload a lesson PDF or photo (PDF, JPG, PNG, WEBP, HEIC, or HEIF; max 20MB)'}</p>
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                type="submit"
                disabled={createVideoMutation.isPending || updateVideoMutation.isPending || uploading.video || uploading.thumbnail || uploading.notes}
                className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700"
              >
                <Save className="w-4 h-4 mr-2" />
                {createVideoMutation.isPending || updateVideoMutation.isPending ? 'Saving...' : editingVideo ? 'Update Video' : 'Upload Video'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Announcement Dialog */}
      <Dialog open={announcementDialogOpen} onOpenChange={(open) => { if (!open) resetAnnouncementForm(); setAnnouncementDialogOpen(open); }}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAnnouncement ? 'Edit Announcement' : 'New Announcement'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAnnouncementSubmit} className="space-y-5">
            <div>
              <Label htmlFor="announcement-title">Title *</Label>
              <Input
                id="announcement-title"
                value={announcementForm.title}
                onChange={(e) => setAnnouncementForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Important: Exam Schedule Update"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="announcement-content">Content *</Label>
              <Textarea
                id="announcement-content"
                value={announcementForm.content}
                onChange={(e) => setAnnouncementForm(prev => ({ ...prev, content: e.target.value }))}
                placeholder="Enter your announcement message..."
                className="mt-1.5 min-h-[120px]"
              />
            </div>

            <div>
              <Label>Priority</Label>
              <Select value={announcementForm.priority} onValueChange={(v) => setAnnouncementForm(prev => ({ ...prev, priority: v }))}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={resetAnnouncementForm}>Cancel</Button>
              <Button
                type="submit"
                disabled={createAnnouncementMutation.isPending || updateAnnouncementMutation.isPending}
                className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700"
              >
                <Save className="w-4 h-4 mr-2" />
                {createAnnouncementMutation.isPending || updateAnnouncementMutation.isPending ? 'Saving...' : editingAnnouncement ? 'Update Announcement' : 'Post Announcement'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}