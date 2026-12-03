import React, { useState, useEffect } from 'react';
import { prince } from '@/api/princeClient';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { format, isValid, parseISO } from 'date-fns';
import { Search, Grid, List, X, BookOpen, SlidersHorizontal, ArrowUpDown, Clock, Eye } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/AuthContext';
import VideoCard from '../components/videos/VideoCard';
import GradeCard from '@/components/videos/GradeCard';
import { getLessonLoadErrorMessage } from '@/lib/lessonErrors';
import { matchesLessonSearch } from '@/lib/lessonSearch';

const grades = ['Grade 10', 'Grade 11', 'Grade 12'];
const tiers = ['Standard', 'Premium'];

export default function Categories() {
  const { user } = useAuth();
  const initialParams = new URLSearchParams(window.location.search);
  const initialGrade = initialParams.get('grade');
  const initialDate = initialParams.get('date');
  const isDateParam = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && isValid(parseISO(value));
  const initialDateFrom = initialParams.get('from');
  const initialDateTo = initialParams.get('to');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [selectedGrade, setSelectedGrade] = useState(grades.includes(initialGrade) ? initialGrade : null);
  const [selectedTopic, setSelectedTopic] = useState(initialParams.get('topic') || null);
  const [selectedDateFrom, setSelectedDateFrom] = useState(
    isDateParam(initialDateFrom) ? initialDateFrom : isDateParam(initialDate) ? initialDate : '',
  );
  const [selectedDateTo, setSelectedDateTo] = useState(
    isDateParam(initialDateTo) ? initialDateTo : isDateParam(initialDate) ? initialDate : '',
  );
  const [selectedTier, setSelectedTier] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [maxDuration, setMaxDuration] = useState(60);
  const [minViews, setMinViews] = useState(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user?.grade && grades.includes(user.grade) && !initialGrade) {
      setSelectedGrade((grade) => grade || user.grade);
    }
  }, [initialGrade, user?.grade]);

  const { data: videos = [], isPending: videosPending, isError: videosFailed, error: videosError, refetch: refetchVideos } = useQuery({
    queryKey: ['videos'],
    queryFn: () => prince.entities.Video.list('-created_date'),
  });

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites', user?.email],
    queryFn: () => prince.entities.Favorite.filter({ user_email: user?.email }),
    enabled: !!user?.email,
  });

  const favoriteVideoIds = favorites.map(f => f.video_id);

  const toggleFavoriteMutation = useMutation({
    mutationFn: async (videoId) => {
      const existing = favorites.find(f => f.video_id === videoId);
      if (existing) await prince.entities.Favorite.delete(existing.id);
      else await prince.entities.Favorite.create({ video_id: videoId, user_email: user.email });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  const filteredVideos = videos.filter(video => {
    const matchesSearch = matchesLessonSearch(video, searchQuery, {
      from: selectedDateFrom,
      to: selectedDateTo,
    });
    const matchesGrade = !selectedGrade || video.grade === selectedGrade;
    const matchesTopic = !selectedTopic || video.topic === selectedTopic;
    const matchesTier = !selectedTier || video.tier === selectedTier;
    const matchesDuration = !maxDuration || maxDuration === 60 || (video.duration_minutes || 0) <= maxDuration;
    const matchesViews = !minViews || (video.views || 0) >= minViews;
    return matchesSearch && matchesGrade && matchesTopic && matchesTier && matchesDuration && matchesViews;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'newest':
        return new Date(b.created_date) - new Date(a.created_date);
      case 'oldest':
        return new Date(a.created_date) - new Date(b.created_date);
      case 'most_viewed':
        return (b.views || 0) - (a.views || 0);
      case 'least_viewed':
        return (a.views || 0) - (b.views || 0);
      case 'duration_asc':
        return (a.duration_minutes || 0) - (b.duration_minutes || 0);
      case 'duration_desc':
        return (b.duration_minutes || 0) - (a.duration_minutes || 0);
      default:
        return 0;
    }
  });

  const gradeVideoCounts = grades.reduce((acc, g) => {
    acc[g] = videos.filter(v => v.grade === g).length;
    return acc;
  }, {});

  // Get topics that actually have videos for selected grade
  const availableTopics = [...new Set(
    videos
      .filter(video => !selectedGrade || video.grade === selectedGrade)
      .map(video => video.topic)
      .filter(Boolean)
  )];

  const myGrade = user?.grade && grades.includes(user.grade) ? user.grade : null;
  const clearDateRange = () => { setSelectedDateFrom(''); setSelectedDateTo(''); };
  const cancelSearch = () => { setSearchInput(''); setSearchQuery(''); };
  const handleSearch = (event) => {
    event.preventDefault();
    setSearchQuery(searchInput.trim());
  };
  const clearAll = () => { setSelectedGrade(myGrade); setSelectedTopic(null); setSelectedTier(null); cancelSearch(); clearDateRange(); setMaxDuration(60); setMinViews(0); };
  const hasDateRange = selectedDateFrom || selectedDateTo;
  const hasFilters = (selectedGrade && selectedGrade !== myGrade) || selectedTopic || selectedTier || searchQuery || hasDateRange || maxDuration !== 60 || minViews > 0;

  return (
    <div className="min-h-screen bg-[#080d1a]">
      {/* Header */}
      <div className="sticky top-16 z-20 border-b border-white/8 bg-[rgba(8,13,26,0.95)] backdrop-blur-[20px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          {/* Search + view toggle + filters */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-[360px]">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  placeholder="Search lessons, topics..."
                  aria-label="Search lessons"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  className="h-10 bg-white/5 pl-10 text-slate-700 placeholder:text-slate-500 focus-visible:border-violet-500/60 dark:text-white"
                />
              </div>
              <Button type="submit" className="h-10 shrink-0">Search</Button>
              {(searchInput || searchQuery) && (
                <Button type="button" variant="outline" onClick={cancelSearch} className="h-10 shrink-0 border-white/10 text-slate-600 dark:text-slate-300">
                  Cancel
                </Button>
              )}
            </form>
            <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
              <label className="text-xs text-slate-400" htmlFor="lesson-date-from">From</label>
              <Input
                id="lesson-date-from"
                type="date"
                aria-label="Upload date from"
                value={selectedDateFrom}
                max={selectedDateTo || undefined}
                onChange={(event) => {
                  const date = event.target.value;
                  setSelectedDateFrom(date);
                  if (date && selectedDateTo && date > selectedDateTo) setSelectedDateTo('');
                }}
                className="h-10 w-[145px] cursor-pointer border-white/10 bg-white/5 px-2 text-white [color-scheme:dark]"
              />
              <label className="text-xs text-slate-400" htmlFor="lesson-date-to">To</label>
              <Input
                id="lesson-date-to"
                type="date"
                aria-label="Upload date to"
                value={selectedDateTo}
                min={selectedDateFrom || undefined}
                onChange={(event) => {
                  const date = event.target.value;
                  setSelectedDateTo(date);
                  if (date && selectedDateFrom && date < selectedDateFrom) setSelectedDateFrom('');
                }}
                className="h-10 w-[145px] cursor-pointer border-white/10 bg-white/5 px-2 text-white [color-scheme:dark]"
              />
            </div>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="h-10 w-[140px] border-white/10 bg-white/5 text-slate-700 dark:text-white">
                <ArrowUpDown className="w-4 h-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="oldest">Oldest</SelectItem>
                <SelectItem value="most_viewed">Most Viewed</SelectItem>
                <SelectItem value="least_viewed">Least Viewed</SelectItem>
                <SelectItem value="duration_asc">Duration: Short</SelectItem>
                <SelectItem value="duration_desc">Duration: Long</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => setIsFilterDialogOpen(true)}
              variant="outline"
              className={`h-10 shrink-0 ${maxDuration !== 60 || minViews > 0 ? 'border-violet-500 text-violet-400' : 'border-white/10 text-slate-400'}`}
            >
              <SlidersHorizontal className="w-4 h-4 mr-2" />
              Filters
            </Button>
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-1">
              <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                <Grid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Grade filters */}
          <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1 scrollbar-hide">
            <button onClick={clearAll} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${!hasFilters ? 'bg-violet-600 text-white' : 'bg-white/8 text-slate-400 hover:bg-white/12 hover:text-white border border-white/10'}`}>
              All
            </button>
            {!myGrade && grades.map(grade => (
              <button key={grade} onClick={() => { setSelectedGrade(selectedGrade === grade ? null : grade); setSelectedTopic(null); }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedGrade === grade ? 'bg-violet-600 text-white' : 'bg-white/8 text-slate-400 hover:bg-white/12 hover:text-white border border-white/10'}`}>
                {grade} <span className="opacity-60 ml-1">({gradeVideoCounts[grade]})</span>
              </button>
            ))}
            <div className="w-px h-4 bg-white/10 mx-1" />
            {tiers.map(tier => (
              <button key={tier} onClick={() => setSelectedTier(selectedTier === tier ? null : tier)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedTier === tier ? 'bg-amber-500 text-white' : 'bg-white/8 text-slate-400 hover:bg-white/12 hover:text-white border border-white/10'}`}>
                {tier}
              </button>
            ))}
          </div>

          {/* Topic filters */}
          {(selectedGrade || searchQuery) && availableTopics.length > 0 && (
            <div className="flex items-center gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
              <span className="text-xs text-slate-500 whitespace-nowrap">Topic:</span>
              {availableTopics.map(topic => (
                <button key={topic} onClick={() => setSelectedTopic(selectedTopic === topic ? null : topic)}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all ${selectedTopic === topic ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-white/5 text-slate-400 hover:text-white border border-white/8'}`}>
                  {topic}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Grade cards when no filter */}
        {!selectedGrade && !searchQuery && !hasDateRange && !selectedTier && (
          <div className="mb-12">
            <h2 className="text-xl font-bold text-white mb-6">Browse by Grade</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {grades.map((grade, index) => (
                <GradeCard key={grade} grade={grade} videoCount={videosPending || videosFailed ? undefined : gradeVideoCounts[grade]} index={index} />
              ))}
            </div>
          </div>
        )}

        {/* Active filter chips */}
        {hasFilters && (
          <div className="flex items-center gap-2 mb-6 flex-wrap">
            <span className="text-xs text-slate-500">Showing:</span>
            {selectedGrade && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-violet-500/20 text-violet-300 border border-violet-500/30">{selectedGrade} <button onClick={() => { setSelectedGrade(null); setSelectedTopic(null); }}><X className="w-3 h-3" /></button></span>}
            {selectedTopic && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">{selectedTopic} <button onClick={() => setSelectedTopic(null)}><X className="w-3 h-3" /></button></span>}
            {selectedTier && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30">{selectedTier} <button onClick={() => setSelectedTier(null)}><X className="w-3 h-3" /></button></span>}
            {searchQuery && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-white/10 text-slate-300 border border-white/15">"{searchQuery}" <button onClick={cancelSearch} aria-label="Cancel lesson search"><X className="w-3 h-3" /></button></span>}
            {hasDateRange && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-white/10 text-slate-300 border border-white/15">
                Uploaded {selectedDateFrom ? format(parseISO(selectedDateFrom), 'MMM d, yyyy') : 'any date'} to {selectedDateTo ? format(parseISO(selectedDateTo), 'MMM d, yyyy') : 'any date'}
                <button onClick={clearDateRange} aria-label="Clear upload date range"><X className="w-3 h-3" /></button>
              </span>
            )}
            <button onClick={clearAll} className="text-xs text-slate-500 hover:text-white underline">Clear all</button>
          </div>
        )}

        {/* Results count */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">
            {selectedGrade ? `${selectedGrade}${selectedTopic ? ` · ${selectedTopic}` : ''}` : searchQuery ? `Results for "${searchQuery}"` : hasDateRange ? 'Lessons by upload date' : 'All Lessons'}
          </h2>
          <span className="text-sm text-slate-500">
            {videosPending || videosFailed ? '' : `${filteredVideos.length} ${filteredVideos.length === 1 ? 'lesson' : 'lessons'}`}
          </span>
        </div>

        {/* Loading */}
        {videosPending ? (
          <div className={`grid gap-5 ${viewMode === 'grid' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'}`}>
            {[...Array(8)].map((_, i) => (
              <div key={i} className="rounded-2xl overflow-hidden border border-white/8 bg-white/4">
                <div className="aspect-video skeleton" />
                <div className="p-4 space-y-2">
                  <div className="skeleton h-3 w-20 rounded" />
                  <div className="skeleton h-4 w-full rounded" />
                  <div className="skeleton h-3 w-28 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : videosFailed ? (
          <div role="alert" className="rounded-xl border border-red-400/30 bg-red-950/50 px-4 py-6 text-center text-sm text-red-100">
            <p>{getLessonLoadErrorMessage(videosError)}</p>
            <button type="button" onClick={() => refetchVideos()} className="mt-3 font-semibold underline underline-offset-2 hover:text-white">
              Try again
            </button>
          </div>
        ) : filteredVideos.length > 0 ? (
          <div className={`grid gap-5 ${viewMode === 'grid' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1 max-w-3xl'}`}>
            {filteredVideos.map((video, i) => (
              <motion.div key={video.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.4) }}>
                <VideoCard
                  video={video}
                  isFavorited={favoriteVideoIds.includes(video.id)}
                  onToggleFavorite={(id) => user && toggleFavoriteMutation.mutate(id)}
                  showFavorite={!!user}
                  listMode={viewMode === 'list'}
                />
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8 text-slate-500" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">No lessons found</h3>
            <p className="text-slate-500 text-sm mb-4">
              {searchQuery ? `No results for "${searchQuery}".` : 'No lessons match your filters.'}
            </p>
            <button onClick={clearAll} className="text-violet-400 hover:text-violet-300 text-sm underline">Clear filters</button>
          </div>
        )}
      </div>

      {/* Advanced Filter Dialog */}
      <Dialog open={isFilterDialogOpen} onOpenChange={setIsFilterDialogOpen}>
        <DialogContent className="bg-slate-900 border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Advanced Filters</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Duration Filter */}
            <div>
              <Label className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4" />
                Max Duration: {maxDuration === 60 ? 'Any' : `${maxDuration} min`}
              </Label>
              <Slider
                value={[maxDuration]}
                onValueChange={(v) => setMaxDuration(v[0])}
                min={5}
                max={60}
                step={5}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>5 min</span>
                <span>60+ min</span>
              </div>
            </div>

            {/* Views Filter */}
            <div>
              <Label className="flex items-center gap-2 mb-3">
                <Eye className="w-4 h-4" />
                Minimum Views: {minViews === 0 ? 'Any' : minViews}
              </Label>
              <Slider
                value={[minViews]}
                onValueChange={(v) => setMinViews(v[0])}
                min={0}
                max={1000}
                step={50}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>0</span>
                <span>1000+</span>
              </div>
            </div>

            {/* Reset Button */}
            <Button
              onClick={() => { setMaxDuration(60); setMinViews(0); }}
              variant="outline"
              className="w-full"
            >
              Reset Filters
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
