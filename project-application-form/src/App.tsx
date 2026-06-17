import { useState, useRef } from 'react';
import type { FormEvent } from 'react';
import './index.css';

const REQUIRED_FIELDS = [
  'fullname', 'emailaddress', 'phonenumber', 'projectlocation',
  'projecttype', 'proposedarea', 'estimatedbudget', 'completiontimeline',
  'landownership', 'govapprovals', 'hiredarchitect'
];

function App() {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [filesData, setFilesData] = useState<Record<string, { name: string; type: string; base64: string }>>({});

  const errorRef = useRef<HTMLDivElement>(null);

  // Clear specific error on input
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: false }));
    }
  };

  const handleFileUpload = (field: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64String = result.includes(',') ? result.split(',')[1] : result;
      setFilesData(prev => ({
        ...prev,
        [field]: { name: file.name, type: file.type, base64: base64String }
      }));
    };
    reader.readAsDataURL(file);
  };

  const validate = () => {
    let isValid = true;
    const newErrors: Record<string, boolean> = {};

    REQUIRED_FIELDS.forEach(f => {
      const val = (formData[f] || '').trim();
      const isInvalid = 
        !val || 
        (f === 'emailaddress' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val)) ||
        (f === 'proposedarea' && (isNaN(Number(val)) || Number(val) <= 0));
        
      if (isInvalid) {
        newErrors[f] = true;
        isValid = false;
      }
    });

    if (formData['projecttype'] === 'Other') {
      const customVal = (formData['custom-projecttype'] || '').trim();
      if (!customVal || customVal.length < 3) {
        newErrors['custom-projecttype'] = true;
        isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      // Small timeout to allow DOM to update before scrolling
      setTimeout(() => {
        const firstErr = document.querySelector('.err');
        if (firstErr) firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 0);
      return;
    }

    setIsSubmitting(true);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '/api/lms/google-form/submit';
      const submissionData = { ...formData };
      if (submissionData.projecttype === 'Other') {
        submissionData.projecttype = (submissionData['custom-projecttype'] || '').trim();
      }

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Bypass-Tunnel-Reminder': 'true'
        },
        body: JSON.stringify({ ...submissionData, files: filesData, source: 'Arkoo LMS Form' })
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Submission failed (status ' + res.status + ')');

      setShowSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (err: any) {
      setSubmitError(err.message || 'Something went wrong. Please try again.');
      if (errorRef.current) {
        errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page">
      <header>
        <div className="logo">
          <div className="logo-dot">🏗</div>
          <span>Arkoo Prebuild</span>
        </div>
        <span className="header-tag">Project Specification Form</span>
      </header>

      <main>
        <div className="card">
          <div className="card-header">
            <div className="chip">🏢 Project Specification Form</div>
            <div className="card-title">Tell Us About Your Project</div>
            <div className="card-subtitle">Fill in your details below and our engineering team will prepare a custom layout and cost estimate for you.</div>
          </div>

          <div id="success-screen" className={showSuccess ? 'show' : ''}>
            <div className="success-icon">✅</div>
            <div className="success-title">Specifications Received!</div>
            <div className="success-body">
              Thank you for submitting your project details. Our engineering team is reviewing your specifications and will reach out to you shortly with a custom layout and cost estimate.
            </div>
            <div className="success-badge">
              📩 A confirmation email has been sent to your inbox.
            </div>
          </div>

          <div className="card-body" style={{ display: showSuccess ? 'none' : 'block' }}>
            <div 
              ref={errorRef}
              className={`alert alert-err ${submitError ? 'show' : ''}`} 
              role="alert"
            >
              <span>⚠️</span>
              <span>{submitError || 'Something went wrong. Please try again.'}</span>
            </div>

            <form noValidate onSubmit={handleSubmit}>
              <input 
                type="text" 
                name="_gotcha" 
                style={{ display: 'none' }} 
                tabIndex={-1} 
                autoComplete="off" 
                onChange={(e) => handleInputChange('_gotcha', e.target.value)}
              />

              {/* Section 1: Your Details */}
              <div className="section">
                <div className="section-header">
                  <div className="section-icon">👤</div>
                  <div>
                    <div className="section-title">Your Details</div>
                    <div className="section-sub">Contact information so we can reach you</div>
                  </div>
                </div>

                <div className="grid">
                  <div className="field span-2">
                    <label htmlFor="fullname">Full Name <span className="required">*</span></label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon">👤</span>
                      <input 
                        type="text" 
                        id="fullname" 
                        className={errors['fullname'] ? 'err' : ''}
                        placeholder="e.g. Rajesh Kumar" 
                        autoComplete="name" 
                        value={formData['fullname'] || ''}
                        onChange={e => handleInputChange('fullname', e.target.value)}
                      />
                    </div>
                    <div className={`field-error ${errors['fullname'] ? 'show' : ''}`}>
                      ⚠ Full name is required.
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="emailaddress">Email Address <span className="required">*</span></label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon">📧</span>
                      <input 
                        type="email" 
                        id="emailaddress" 
                        className={errors['emailaddress'] ? 'err' : ''}
                        placeholder="you@example.com" 
                        autoComplete="email" 
                        inputMode="email"
                        value={formData['emailaddress'] || ''}
                        onChange={e => handleInputChange('emailaddress', e.target.value)}
                      />
                    </div>
                    <div className={`field-error ${errors['emailaddress'] ? 'show' : ''}`}>
                      ⚠ Enter a valid email address.
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="phonenumber">Phone Number <span className="required">*</span></label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon">📞</span>
                      <input 
                        type="tel" 
                        id="phonenumber" 
                        className={errors['phonenumber'] ? 'err' : ''}
                        placeholder="+91 98765 43210" 
                        autoComplete="tel" 
                        inputMode="tel"
                        value={formData['phonenumber'] || ''}
                        onChange={e => handleInputChange('phonenumber', e.target.value)}
                      />
                    </div>
                    <div className={`field-error ${errors['phonenumber'] ? 'show' : ''}`}>
                      ⚠ Phone number is required.
                    </div>
                  </div>
                </div>
              </div>

              <div className="divider"></div>

              {/* Section 2: Project Details */}
              <div className="section">
                <div className="section-header">
                  <div className="section-icon">🏗</div>
                  <div>
                    <div className="section-title">Project Details</div>
                    <div className="section-sub">Specifications for your structure</div>
                  </div>
                </div>

                <div className="grid">
                  <div className="field span-2">
                    <label htmlFor="projectlocation">Project Location <span className="required">*</span></label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon">📍</span>
                      <input 
                        type="text" 
                        id="projectlocation" 
                        className={errors['projectlocation'] ? 'err' : ''}
                        placeholder="City / State (e.g. Pune, Maharashtra)" 
                        autoComplete="off"
                        value={formData['projectlocation'] || ''}
                        onChange={e => handleInputChange('projectlocation', e.target.value)}
                      />
                    </div>
                    <div className={`field-error ${errors['projectlocation'] ? 'show' : ''}`}>
                      ⚠ Project location is required.
                    </div>
                  </div>

                   <div className="field">
                    <label htmlFor="projecttype">Project Type <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">🏢</span>
                      <select 
                        id="projecttype"
                        className={errors['projecttype'] ? 'err' : ''}
                        value={formData['projecttype'] || ''}
                        onChange={e => handleInputChange('projecttype', e.target.value)}
                      >
                        <option value="">Select structure type…</option>
                        <option>PEB Structure</option>
                        <option>PEB Warehouse</option>
                        <option>Industrial Shed</option>
                        <option>Commercial Space</option>
                        <option>Interior Design</option>
                        <option>Architectural Pre-Build</option>
                        <option value="Other">Other (Write on own)</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['projecttype'] ? 'show' : ''}`}>
                      ⚠ Please select a project type.
                    </div>
                  </div>

                  {formData['projecttype'] === 'Other' && (
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="custom-projecttype">Custom Project Type <span className="required">*</span></label>
                      <div className="input-wrap has-icon">
                        <span className="input-icon">📝</span>
                        <input 
                          type="text" 
                          id="custom-projecttype" 
                          className={errors['custom-projecttype'] ? 'err' : ''}
                          placeholder="Type your custom project type" 
                          value={formData['custom-projecttype'] || ''}
                          onChange={e => handleInputChange('custom-projecttype', e.target.value)}
                        />
                      </div>
                      <div className={`field-error ${errors['custom-projecttype'] ? 'show' : ''}`}>
                        ⚠ Custom project type must be at least 3 characters.
                      </div>
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor="proposedarea">Proposed Area (Sq. Ft.) <span className="required">*</span></label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon">📐</span>
                      <input 
                        type="number" 
                        id="proposedarea" 
                        className={errors['proposedarea'] ? 'err' : ''}
                        placeholder="e.g. 5000" 
                        min="1" 
                        inputMode="numeric"
                        value={formData['proposedarea'] || ''}
                        onChange={e => handleInputChange('proposedarea', e.target.value)}
                      />
                    </div>
                    <div className={`field-error ${errors['proposedarea'] ? 'show' : ''}`}>
                      ⚠ Enter a valid area (numbers only).
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="estimatedbudget">Estimated Budget <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">💰</span>
                      <select 
                        id="estimatedbudget"
                        className={errors['estimatedbudget'] ? 'err' : ''}
                        value={formData['estimatedbudget'] || ''}
                        onChange={e => handleInputChange('estimatedbudget', e.target.value)}
                      >
                        <option value="">Select budget range…</option>
                        <option>Under 10 Lakhs</option>
                        <option>10 – 25 Lakhs</option>
                        <option>25 – 50 Lakhs</option>
                        <option>50 Lakhs – 1 Crore</option>
                        <option>Above 1 Crore</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['estimatedbudget'] ? 'show' : ''}`}>
                      ⚠ Please select a budget range.
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="completiontimeline">Completion Timeline <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">⏱</span>
                      <select 
                        id="completiontimeline"
                        className={errors['completiontimeline'] ? 'err' : ''}
                        value={formData['completiontimeline'] || ''}
                        onChange={e => handleInputChange('completiontimeline', e.target.value)}
                      >
                        <option value="">Select timeline…</option>
                        <option>Immediate (ASAP)</option>
                        <option>Within 1 Month</option>
                        <option>1 – 3 Months</option>
                        <option>3 – 6 Months</option>
                        <option>6 – 12 Months</option>
                        <option>Exploring / Not Sure</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['completiontimeline'] ? 'show' : ''}`}>
                      ⚠ Please select a timeline.
                    </div>
                  </div>

                  <div className="field span-2">
                    <label htmlFor="additionalrequirements">Additional Requirements / Design Notes</label>
                    <div className="input-wrap has-icon">
                      <span className="input-icon top">📝</span>
                      <textarea 
                        id="additionalrequirements" 
                        placeholder="Any special requirements, number of floors, overhead crane, mezzanine floor, special design preferences, etc."
                        value={formData['additionalrequirements'] || ''}
                        onChange={e => handleInputChange('additionalrequirements', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="divider"></div>

              {/* Section 3: Engineering & Regulatory */}
              <div className="section">
                <div className="section-header">
                  <div className="section-icon">📋</div>
                  <div>
                    <div className="section-title">Engineering & Regulatory</div>
                    <div className="section-sub">Details about land, approvals, and documents</div>
                  </div>
                </div>

                <div className="grid">
                  <div className="field">
                    <label htmlFor="landownership">Land Ownership Status <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">🗺️</span>
                      <select 
                        id="landownership"
                        className={errors['landownership'] ? 'err' : ''}
                        value={formData['landownership'] || ''}
                        onChange={e => handleInputChange('landownership', e.target.value)}
                      >
                        <option value="">Select status…</option>
                        <option>Owned</option>
                        <option>Leased</option>
                        <option>In Process of Acquiring</option>
                        <option>Not Acquired Yet</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['landownership'] ? 'show' : ''}`}>
                      ⚠ Please select land ownership status.
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="govapprovals">Government Approvals Completed? <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">🏛️</span>
                      <select 
                        id="govapprovals"
                        className={errors['govapprovals'] ? 'err' : ''}
                        value={formData['govapprovals'] || ''}
                        onChange={e => handleInputChange('govapprovals', e.target.value)}
                      >
                        <option value="">Select yes/no…</option>
                        <option>Yes</option>
                        <option>No</option>
                        <option>In Progress</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['govapprovals'] ? 'show' : ''}`}>
                      ⚠ Please select approval status.
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="hiredarchitect">Have you hired an architect? <span className="required">*</span></label>
                    <div className="input-wrap has-icon select-wrap">
                      <span className="input-icon">📐</span>
                      <select 
                        id="hiredarchitect"
                        className={errors['hiredarchitect'] ? 'err' : ''}
                        value={formData['hiredarchitect'] || ''}
                        onChange={e => handleInputChange('hiredarchitect', e.target.value)}
                      >
                        <option value="">Select yes/no…</option>
                        <option>Yes</option>
                        <option>No</option>
                      </select>
                    </div>
                    <div className={`field-error ${errors['hiredarchitect'] ? 'show' : ''}`}>
                      ⚠ Please select architect status.
                    </div>
                  </div>
                </div>
              </div>

              <div className="divider"></div>

              {/* Section 4: Document Uploads */}
              <div className="section">
                <div className="section-header">
                  <div className="section-icon">📁</div>
                  <div>
                    <div className="section-title">Document Uploads <span style={{fontSize: '0.8em', fontWeight: 'normal', color: '#666'}}>(Optional but Recommended)</span></div>
                    <div className="section-sub">Upload relevant project files</div>
                  </div>
                </div>
                <div className="grid">
                  <div className="field">
                    <label>Architectural Drawings (PDF, Image)</label>
                    <input style={{marginTop: '0.5rem'}} type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => handleFileUpload('architecturalDrawings', e)} />
                  </div>
                  <div className="field">
                    <label>Tender Drawings (PDF)</label>
                    <input style={{marginTop: '0.5rem'}} type="file" accept=".pdf" onChange={(e) => handleFileUpload('tenderDrawings', e)} />
                  </div>
                  <div className="field span-2">
                    <label>Supporting Documents (PDF, Word)</label>
                    <input style={{marginTop: '0.5rem'}} type="file" accept=".pdf,.doc,.docx" onChange={(e) => handleFileUpload('supportingDocuments', e)} />
                  </div>
                </div>
              </div>

              <button type="submit" className="submit-btn" disabled={isSubmitting}>
                <div className={`spinner ${isSubmitting ? 'show' : ''}`}></div>
                <span>{isSubmitting ? 'Submitting…' : '🚀 Submit Project Specifications'}</span>
              </button>
              <p className="note">Fields marked <span style={{ color: '#f87171' }}>*</span> are required &nbsp;·&nbsp; Your data is secure</p>
            </form>
          </div>
        </div>
      </main>

      <footer>© {new Date().getFullYear()} Arkoo Pre-Build Pvt. Ltd. · All rights reserved.</footer>
    </div>
  );
}

export default App;
