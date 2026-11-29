import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  LoadingSpinner,
  Select,
  SuccessBanner,
} from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import type { FamilyMember } from '../types/api';

export function FamilyPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<FamilyMember['ageRange']>('adult');
  const [sensitivities, setSensitivities] = useState('');
  const [schedule, setSchedule] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['family'],
    queryFn: () => apiRequest<{ members: FamilyMember[] }>('/family'),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      apiRequest('/family', {
        method: 'POST',
        body: JSON.stringify({
          name,
          ageRange,
          sensitivityPreferences: sensitivities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          outdoorSchedule: schedule || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['family'] });
      setStatusMsg(`Added household profile for ${name}.`);
      setName('');
      setSensitivities('');
      setSchedule('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/family/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['family'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Family Profiles</h1>
        <p className="text-sm text-slate-600">
          Private household profiles used to tailor outdoor and indoor air-quality guidance. No medical diagnoses required.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Add Household Member</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="fam-name" required>
                  Name or Nickname
                </Label>
                <Input
                  id="fam-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="fam-age" required>
                  Age Range
                </Label>
                <Select
                  id="fam-age"
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value as FamilyMember['ageRange'])}
                >
                  <option value="child">Child</option>
                  <option value="teen">Teen</option>
                  <option value="adult">Adult</option>
                  <option value="senior">Senior</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="fam-sensitivities">
                  General Sensitivities (comma-separated, optional)
                </Label>
                <Input
                  id="fam-sensitivities"
                  value={sensitivities}
                  onChange={(e) => setSensitivities(e.target.value)}
                  placeholder="e.g. dust, pollen, smoke"
                />
              </div>
              <div>
                <Label htmlFor="fam-schedule">Typical Outdoor Schedule (optional)</Label>
                <Input
                  id="fam-schedule"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. School commute 8am, park 5pm"
                />
              </div>
              <Button type="submit" className="w-full" disabled={addMutation.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Household Members
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <LoadingSpinner />
            ) : (data?.members ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-600">
                No family profiles added yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {(data?.members ?? []).map((m) => (
                  <li
                    key={m.id}
                    className="flex items-start justify-between rounded-xl border border-slate-200 p-4 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {m.name}{' '}
                        <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                          {m.ageRange}
                        </span>
                      </div>
                      {m.sensitivityPreferences.length > 0 && (
                        <div className="mt-1 text-xs text-slate-600">
                          Sensitivities: {m.sensitivityPreferences.join(', ')}
                        </div>
                      )}
                      {m.outdoorSchedule && (
                        <div className="mt-1 text-xs text-slate-600">
                          Schedule: {m.outdoorSchedule}
                        </div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(m.id)}
                      aria-label={`Remove ${m.name}`}
                    >
                      <Trash2 className="h-4 w-4 text-slate-600 hover:text-red-700" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
