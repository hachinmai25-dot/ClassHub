import { useState } from 'react'
import { Camera, Save, UserCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { syncStudentEnrollmentProfiles, uploadProfilePhoto } from '@/services/classroom'
import { getInitials } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function ProfilePage() {
  const { profile, updateUserProfile } = useAuth()
  const [name, setName] = useState(profile?.name ?? '')
  const [rollNumber, setRollNumber] = useState(profile?.rollNumber ?? '')
  const [department, setDepartment] = useState(profile?.department ?? '')
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  if (!profile) return null

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.')
      return
    }
    setUploadingPhoto(true)
    try {
      const photoURL = await uploadProfilePhoto(profile.uid, file)
      await updateUserProfile({ photoURL })
      await syncStudentEnrollmentProfiles({ ...profile, photoURL })
      toast.success('Profile photo updated!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload photo.')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !department.trim()) {
      toast.error('Name and department are required.')
      return
    }
    setSaving(true)
    try {
      const updates = {
        name: name.trim(),
        department: department.trim(),
        rollNumber: rollNumber.trim(),
      }
      await updateUserProfile(updates)
      await syncStudentEnrollmentProfiles({ ...profile, ...updates })
      toast.success('Profile saved!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <UserCircle className="h-6 w-6 text-primary" />
          My Profile
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your student identity, department details, and profile photo.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="relative">
              <Avatar className="h-20 w-20 border">
                <AvatarImage src={profile.photoURL} alt={profile.name} />
                <AvatarFallback className="text-lg">{getInitials(profile.name)}</AvatarFallback>
              </Avatar>
              <label
                htmlFor="profile-photo-upload"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border bg-card shadow-sm hover:bg-accent"
                title="Change photo"
              >
                <Camera className="h-4 w-4" />
                <input
                  id="profile-photo-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoChange}
                />
              </label>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle>{profile.name}</CardTitle>
                <Badge variant="secondary" className="capitalize">
                  {profile.role}
                </Badge>
              </div>
              <CardDescription>{profile.email}</CardDescription>
              {uploadingPhoto && (
                <p className="text-xs text-primary">Uploading new profile photo...</p>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prof-name">Full Name</Label>
              <Input
                id="prof-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-roll">Roll Number</Label>
                <Input
                  id="prof-roll"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="CS2026-042"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-dept">Department</Label>
                <Input
                  id="prof-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input value={profile.email} disabled />
            </div>

            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
