import { useEffect, useState } from 'react';
import Tesseract from 'tesseract.js';
import {
  Camera,
  CheckCircle2,
  Droplets,
  Home,
  IndianRupee,
  Lock,
  LogOut,
  Receipt,
  RefreshCw,
  Send,
  UserPlus,
  Users,
  X
} from 'lucide-react';

const API_ROOT = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/flats';
const STORAGE_KEY_FLATS = 'flatmate_saved_flats';
const STORAGE_KEY_ACTIVE = 'flatmate_active_flat_id';

export default function App() {
  const [activeTab, setActiveTab] = useState('settle');

  // Private per-browser flat list (stored in localStorage, never fetched globally)
  const [savedFlats, setSavedFlats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_FLATS) || '[]');
    } catch {
      return [];
    }
  });
  const [selectedFlatId, setSelectedFlatId] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVE);
    return raw ? Number(raw) : null;
  });

  const [members, setMembers] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [chores, setChores] = useState([]);

  // Add Expense Form State
  const [title, setTitle] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paidByMemberId, setPaidByMemberId] = useState('');
  const [utrReference, setUtrReference] = useState('');
  const [excludeVegetarians, setExcludeVegetarians] = useState(false);
  const [parsedItems, setParsedItems] = useState([]);

  // Add Roommate & Flat Form State
  const [memberName, setMemberName] = useState('');
  const [memberUpi, setMemberUpi] = useState('');
  const [memberDiet, setMemberDiet] = useState('VEG');
  const [newFlatName, setNewFlatName] = useState('');
  const [newFlatPin, setNewFlatPin] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinPin, setJoinPin] = useState('');

  // Add Chore State
  const [newChoreTitle, setNewChoreTitle] = useState('');

  // OCR & Status State
  const [ocrStatus, setOcrStatus] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const persistFlat = (flat) => {
    setSavedFlats((prev) => {
      const exists = prev.some((f) => f.id === flat.id);
      const updated = exists ? prev.map((f) => (f.id === flat.id ? flat : f)) : [...prev, flat];
      localStorage.setItem(STORAGE_KEY_FLATS, JSON.stringify(updated));
      return updated;
    });
    setSelectedFlatId(flat.id);
    localStorage.setItem(STORAGE_KEY_ACTIVE, String(flat.id));
  };

  const handleLeaveFlat = (flatId) => {
    const updated = savedFlats.filter((f) => f.id !== flatId);
    setSavedFlats(updated);
    localStorage.setItem(STORAGE_KEY_FLATS, JSON.stringify(updated));
    if (updated.length > 0) {
      setSelectedFlatId(updated[0].id);
      localStorage.setItem(STORAGE_KEY_ACTIVE, String(updated[0].id));
    } else {
      setSelectedFlatId(null);
      localStorage.removeItem(STORAGE_KEY_ACTIVE);
      setMembers([]);
      setExpenses([]);
      setSettlements([]);
      setChores([]);
    }
    setMessage({ type: 'success', text: 'Removed flat from this device.' });
  };

  const loadFlatData = async (flatId = selectedFlatId) => {
    if (!flatId) return;
    try {
      const [membersRes, expensesRes, settlementsRes, choresRes] = await Promise.all([
        fetch(`${API_ROOT}/${flatId}/members`),
        fetch(`${API_ROOT}/${flatId}/expenses`),
        fetch(`${API_ROOT}/${flatId}/settlements`),
        fetch(`${API_ROOT}/${flatId}/chores`)
      ]);

      const membersData = await membersRes.json();
      const expensesData = await expensesRes.json();
      const settlementsData = await settlementsRes.json();
      const choresData = await choresRes.json();

      setMembers(membersData);
      setExpenses(expensesData);
      setSettlements(settlementsData);
      setChores(choresData);

      if (membersData.length > 0) {
        setPaidByMemberId(String(membersData[0].id));
      } else {
        setPaidByMemberId('');
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Cannot reach Spring Boot backend. Check that your server is running.'
      });
    }
  };

  useEffect(() => {
    if (selectedFlatId) {
      localStorage.setItem(STORAGE_KEY_ACTIVE, String(selectedFlatId));
      loadFlatData(selectedFlatId);
    }
  }, [selectedFlatId]);

  const preprocessImage = (file) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = 2.5;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const contrast = 1.25;
        for (let i = 0, n = data.length; i < n; i += 4) {
          const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const adjusted = Math.min(255, Math.max(0, (gray - 128) * contrast + 128));
          data[i] = adjusted;
          data[i + 1] = adjusted;
          data[i + 2] = adjusted;
        }
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const wordsToNumber = (wordsStr) => {
    const ones = {
      zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
      ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
      seventeen: 17, eighteen: 18, nineteen: 19
    };
    const tens = {
      twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
    };

    let total = 0;
    let current = 0;
    const tokens = wordsStr.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/);

    for (const word of tokens) {
      if (ones[word] !== undefined) current += ones[word];
      else if (tens[word] !== undefined) current += tens[word];
      else if (word === 'hundred') current = (current || 1) * 100;
      else if (word === 'thousand') {
        total += (current || 1) * 1000;
        current = 0;
      }
    }
    return total + current;
  };

  const extractPrintedGrandTotal = (text) => {
    const wordsMatch = text.match(/Amount in Words\s*[:\-]?\s*Rupees\s+([A-Za-z\s]+?)\s+Only/i);
    if (wordsMatch) {
      const wordsNum = wordsToNumber(wordsMatch[1]);
      if (wordsNum > 0) return wordsNum;
    }

    const grandMatch = text.match(/Grand\s*Tot[a-z0-9]*\s*[:\-]?\s*(?:₹|Rs\.?|INR)?\s*(\d+(?:,\d{3})*\.\d{2})/i);
    if (grandMatch) {
      const raw = grandMatch[1].replace(/,/g, '');
      const val = parseFloat(raw);
      if (/^[23]\d{3}\.\d{2}$/.test(raw) && val > 2000) {
        return parseFloat(raw.slice(1));
      }
      return val;
    }
    return null;
  };

  const parseReceiptLines = (text, printedGrandTotal) => {
    const nonVegRegex = /\b(chicken|mutton|egg|eggs|fish|prawns|shrimp|crab|keema|salami|bacon|sausage|biryani|meat)\b/i;
    const ignoreLineRegex = /(sub[\s\-]*tot|grand[\s\-]*tot|tot[a0o]l|item\s*sub|amount\s*in\s*words|\bpaid\b|\bmrp\b|savings|discount|balance|change|\butr\b|order\s*id|gstin)/i;

    const lines = text.split('\n');
    const items = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || ignoreLineRegex.test(line)) continue;

      const priceMatch = line.match(/(?:₹|Rs\.?|INR)?\s*(\d+(?:,\d{3})*\.\d{2})\s*$/i);
      if (!priceMatch) continue;

      const rawDigits = priceMatch[1].replace(/,/g, '');
      let price = parseFloat(rawDigits);
      if (isNaN(price) || price <= 0) continue;

      const hasSuspiciousPrefix = /^[23]\d{2,3}\.\d{2}$/.test(rawDigits);
      const strippedPrice = hasSuspiciousPrefix ? parseFloat(rawDigits.slice(1)) : price;

      let name = line
        .slice(0, priceMatch.index)
        .replace(/^\d+[\.\)]\s*/, '')
        .replace(/\s+\d+\s*$/, '')
        .replace(/[:\-]+$/, '')
        .trim();

      if (name.length < 2) continue;

      items.push({
        id: `${Date.now()}-${Math.random()}`,
        name,
        price,
        strippedPrice,
        hasSuspiciousPrefix,
        isNonVeg: nonVegRegex.test(name)
      });
    }

    if (printedGrandTotal && items.length > 0) {
      let currentSum = items.reduce((s, i) => s + i.price, 0);
      if (currentSum > printedGrandTotal + 50) {
        for (const item of items) {
          if (item.hasSuspiciousPrefix && item.price > item.strippedPrice) {
            const saving = item.price - item.strippedPrice;
            if (currentSum - saving >= printedGrandTotal - 5) {
              item.price = item.strippedPrice;
              currentSum -= saving;
            }
          }
        }
      }
    }

    const filteredItems = [];
    let runningSum = 0;
    for (const item of items) {
      const matchesRunningSum = filteredItems.length >= 2 && Math.abs(item.price - runningSum) < 1.0;
      const matchesStrippedRunningSum =
        filteredItems.length >= 2 && item.hasSuspiciousPrefix && Math.abs(item.strippedPrice - runningSum) < 1.0;
      const isImpossibleSingleItem =
        printedGrandTotal && items.length > 2 && item.price >= printedGrandTotal - 0.05;

      if (matchesRunningSum || matchesStrippedRunningSum || isImpossibleSingleItem) {
        continue;
      }
      filteredItems.push(item);
      runningSum += item.price;
    }

    return filteredItems.map(({ id, name, price, isNonVeg }) => ({ id, name, price, isNonVeg }));
  };

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrStatus('Scanning receipt & classifying line items...');
    setRawOcrText('');
    setParsedItems([]);

    try {
      const processedDataUrl = await preprocessImage(file);
      const result = await Tesseract.recognize(processedDataUrl, 'eng');
      const text = result.data.text;
      setRawOcrText(text);

      const printedGrandTotal = extractPrintedGrandTotal(text);
      const extractedItems = parseReceiptLines(text, printedGrandTotal);
      setParsedItems(extractedItems);

      let extractedAmount = '';
      if (extractedItems.length > 0) {
        const sum = extractedItems.reduce((acc, item) => acc + item.price, 0);
        extractedAmount = sum.toFixed(2);
      } else if (printedGrandTotal) {
        extractedAmount = printedGrandTotal.toFixed(2);
      } else {
        const numericMatch = text.match(/(?:₹|Rs\.?|INR|Grand Total|Total)\s*[:\-]?\s*(\d+(?:,\d{3})*\.\d{2})/i);
        if (numericMatch) {
          extractedAmount = numericMatch[1].replace(/,/g, '');
        }
      }
      if (extractedAmount) setAmountRupees(extractedAmount);

      const utrMatch = text.match(/\b\d{12}\b/);
      if (utrMatch) setUtrReference(utrMatch[0]);

      let detectedTitle = '';
      if (/blink commerce|blinkit/i.test(text)) detectedTitle = 'Blinkit Groceries';
      else if (/zomato/i.test(text)) detectedTitle = 'Zomato Order';
      else if (/zepto|kirana cart/i.test(text)) detectedTitle = 'Zepto Groceries';
      else if (/swiggy/i.test(text)) detectedTitle = 'Swiggy Order';
      else if (/dmart|d-mart|avenue supermarts/i.test(text)) detectedTitle = 'D-Mart Groceries';

      const hasAnyNonVeg = extractedItems.some((i) => i.isNonVeg) || /\b(chicken|mutton|egg|eggs|fish|prawns|biryani)\b/i.test(text);
      if (extractedItems.length === 0 && hasAnyNonVeg) {
        setExcludeVegetarians(true);
      }

      if (!title) {
        setTitle(detectedTitle || 'Scanned Bill / UPI Payment');
      }

      setOcrStatus(
        extractedItems.length > 0
          ? `Smart Scan found ${extractedItems.length} items and separated Non-Veg vs Shared!`
          : 'Scan complete! Verify extracted details below.'
      );
    } catch {
      setOcrStatus('OCR failed on this image. Enter details manually.');
    }
  };

  const updateItemPrice = (id, newPriceStr) => {
    const newPrice = parseFloat(newPriceStr) || 0;
    setParsedItems((prev) => {
      const updated = prev.map((p) => (p.id === id ? { ...p, price: newPrice } : p));
      const newSum = updated.reduce((s, i) => s + i.price, 0);
      setAmountRupees(newSum.toFixed(2));
      return updated;
    });
  };

  const removeParsedItem = (id) => {
    setParsedItems((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      const newSum = updated.reduce((s, i) => s + i.price, 0);
      setAmountRupees(updated.length > 0 ? newSum.toFixed(2) : '');
      return updated;
    });
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const postExpense = async (payload) => {
        const res = await fetch(`${API_ROOT}/${selectedFlatId}/expenses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save expense');
        return data;
      };

      const nonVegItems = parsedItems.filter((i) => i.isNonVeg);
      const sharedItems = parsedItems.filter((i) => !i.isNonVeg);

      if (parsedItems.length > 0 && nonVegItems.length > 0 && sharedItems.length > 0) {
        const nonVegTotal = Number(nonVegItems.reduce((s, i) => s + i.price, 0).toFixed(2));
        const sharedTotal = Number(sharedItems.reduce((s, i) => s + i.price, 0).toFixed(2));

        await postExpense({
          paidByMemberId: Number(paidByMemberId),
          title: `${title} — Non-Veg (${nonVegItems.map((i) => i.name).join(', ')})`,
          amountRupees: nonVegTotal,
          utrReference: utrReference || null,
          excludeVegetarians: true
        });

        await postExpense({
          paidByMemberId: Number(paidByMemberId),
          title: `${title} — Shared (${sharedItems.map((i) => i.name).join(', ')})`,
          amountRupees: sharedTotal,
          utrReference: null,
          excludeVegetarians: false
        });

        setMessage({
          type: 'success',
          text: `Auto-split "${title}": ₹${nonVegTotal} (Non-Veg only) + ₹${sharedTotal} (All roommates)!`
        });
      } else {
        const onlyNonVeg = parsedItems.length > 0 ? nonVegItems.length > 0 : excludeVegetarians;
        const data = await postExpense({
          paidByMemberId: Number(paidByMemberId),
          title,
          amountRupees: Number(amountRupees),
          utrReference: utrReference || null,
          excludeVegetarians: onlyNonVeg
        });
        setMessage({ type: 'success', text: `Saved "${data.title}" (₹${data.totalAmountRupees})!` });
      }

      setTitle('');
      setAmountRupees('');
      setUtrReference('');
      setExcludeVegetarians(false);
      setParsedItems([]);
      setRawOcrText('');
      setOcrStatus('');
      await loadFlatData(selectedFlatId);
      setActiveTab('settle');
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await fetch(`${API_ROOT}/${selectedFlatId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: memberName,
          upiId: memberUpi,
          dietType: memberDiet
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add roommate');

      setMessage({ type: 'success', text: `Added ${data.name} (${data.dietType}) to flat!` });
      setMemberName('');
      setMemberUpi('');
      setMemberDiet('VEG');
      await loadFlatData(selectedFlatId);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFlat = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await fetch(API_ROOT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newFlatName, pin: newFlatPin })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create flat');

      setNewFlatName('');
      setNewFlatPin('');
      persistFlat(data);
      setActiveTab('flat');
      setMessage({
        type: 'success',
        text: `Created "${data.name}"! Share Invite Code: ${data.inviteCode} + your 4-digit PIN with roommates.`
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API_ROOT}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: joinCode, pin: joinPin })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid invite code or PIN');

      setJoinCode('');
      setJoinPin('');
      persistFlat(data);
      setActiveTab('settle');
      setMessage({ type: 'success', text: `Joined "${data.name}"!` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateChore = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API_ROOT}/${selectedFlatId}/chores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newChoreTitle })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add chore');
      setNewChoreTitle('');
      await loadFlatData(selectedFlatId);
      setMessage({ type: 'success', text: `Added "${data.title}" rotation!` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteChore = async (choreId) => {
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`${API_ROOT}/${selectedFlatId}/chores/${choreId}/complete`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rotate chore');
      await loadFlatData(selectedFlatId);
      setMessage({ type: 'success', text: `Done! Next turn for "${data.title}": ${data.currentMemberName}` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const currentFlat = savedFlats.find((f) => f.id === selectedFlatId);

  // Welcome / Lock Screen when no flat is saved on this device yet
  if (!selectedFlatId || !currentFlat) {
    return (
      <div className="app-container">
        <div className="header">
          <div>
            <h1>FlatMate Reconciler</h1>
            <p style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '4px' }}>
              Private flat access • Protected by Invite Code & PIN
            </p>
          </div>
          <span className="badge"><Lock size={12} style={{ marginRight: '4px' }} /> Private</span>
        </div>

        {message.text && (
          <div className={message.type === 'error' ? 'alert-error' : 'alert-success'}>
            {message.text}
          </div>
        )}

        <div className="card">
          <h2><Lock size={18} /> Join Existing Flat</h2>
          <form onSubmit={handleJoinByCode}>
            <div className="form-group">
              <label>6-Character Invite Code</label>
              <input
                type="text"
                placeholder="e.g., A1B2C3"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="form-group">
              <label>4-Digit Flat PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="e.g., 4829"
                value={joinPin}
                onChange={(e) => setJoinPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                required
              />
            </div>
            <button type="submit" className="submit-btn" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Unlock Flat'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2><Home size={18} /> Create a New Flat</h2>
          <form onSubmit={handleCreateFlat}>
            <div className="form-group">
              <label>Flat / PG Name</label>
              <input
                type="text"
                placeholder="e.g., Bandra Flat 301"
                value={newFlatName}
                onChange={(e) => setNewFlatName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Set a 4-Digit Flat PIN (share with roommates)</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="4 digits (e.g., 4829)"
                value={newFlatPin}
                onChange={(e) => setNewFlatPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                required
              />
            </div>
            <button type="submit" className="submit-btn" style={{ background: '#0f172a' }} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Private Flat'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="header">
        <div>
          <h1>FlatMate Reconciler</h1>
          <p style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '4px' }}>
            {currentFlat.name} (Code: {currentFlat.inviteCode}) • {members.length} Roommates
          </p>
        </div>
        <span className="badge">₹0 OCR + UPI</span>
      </div>

      {message.text && (
        <div className={message.type === 'error' ? 'alert-error' : 'alert-success'}>
          {message.text}
        </div>
      )}

      <div className="tabs" style={{ flexWrap: 'wrap' }}>
        <button
          className={`tab-btn ${activeTab === 'settle' ? 'active' : ''}`}
          onClick={() => setActiveTab('settle')}
        >
          <IndianRupee size={16} /> Settle ({settlements.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'add' ? 'active' : ''}`}
          onClick={() => setActiveTab('add')}
        >
          <Camera size={16} /> Scan / Add
        </button>
        <button
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <Receipt size={16} /> Bills ({expenses.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'chores' ? 'active' : ''}`}
          onClick={() => setActiveTab('chores')}
        >
          <Droplets size={16} /> Chores ({chores.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'flat' ? 'active' : ''}`}
          onClick={() => setActiveTab('flat')}
        >
          <Home size={16} /> Flat ({members.length})
        </button>
      </div>

      {activeTab === 'settle' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h2 style={{ margin: 0 }}><Users size={18} /> Simplified Month-End Transfers</h2>
            <button onClick={() => loadFlatData(selectedFlatId)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
              <RefreshCw size={16} />
            </button>
          </div>

          {settlements.length === 0 ? (
            <p style={{ color: '#64748b' }}>Everyone is completely settled up!</p>
          ) : (
            settlements.map((s, idx) => (
              <div key={idx} className="settlement-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                    {s.fromMemberName} <span style={{ color: '#64748b' }}>pays</span> {s.toMemberName}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
                    UPI: {s.toMemberUpiId}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', marginBottom: '6px' }}>
                    ₹{s.amountRupees.toFixed(2)}
                  </div>
                  <a href={s.upiDeepLink} className="upi-btn">
                    <Send size={14} /> Pay via UPI
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'add' && (
        <div className="card">
          <h2><Camera size={18} /> Scan Receipt or UPI Screenshot</h2>

          <div className="ocr-box">
            <input type="file" accept="image/*" onChange={handleReceiptUpload} />
            <p style={{ fontSize: '0.82rem', color: '#1e40af', marginTop: '8px' }}>
              {ocrStatus || 'Upload a GPay/PhonePe screenshot or grocery bill to auto-fill'}
            </p>
            {rawOcrText && (
              <details style={{ marginTop: '8px', textAlign: 'left', fontSize: '0.78rem' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>View Extracted OCR Text</summary>
                <pre style={{ whiteSpace: 'pre-wrap', marginTop: '6px', background: 'white', padding: '8px', borderRadius: '6px' }}>
                  {rawOcrText}
                </pre>
              </details>
            )}
          </div>

          {members.length === 0 ? (
            <p style={{ color: '#dc2626', fontWeight: 600 }}>
              Add at least one roommate in the "Flat" tab before logging expenses.
            </p>
          ) : (
            <form onSubmit={handleAddExpense}>
              <div className="form-group">
                <label>Paid By</label>
                <select value={paidByMemberId} onChange={(e) => setPaidByMemberId(e.target.value)} required>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.dietType})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Expense Title</label>
                <input
                  type="text"
                  placeholder="e.g., Blinkit Groceries, Water Cans, Chicken"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Total Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g., 450.00"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>UPI UTR Reference ID (Optional — prevents duplicate uploads)</label>
                <input
                  type="text"
                  placeholder="12-digit UPI transaction ref"
                  value={utrReference}
                  onChange={(e) => setUtrReference(e.target.value)}
                />
              </div>

              {parsedItems.length > 0 ? (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', marginBottom: '14px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '8px', color: '#0f172a' }}>
                    Smart Line-Item Split (tap badge to toggle, edit price, or ✕ remove):
                  </div>
                  {parsedItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 8px',
                        marginBottom: '4px',
                        borderRadius: '6px',
                        background: item.isNonVeg ? '#fef2f2' : '#f0fdf4',
                        fontSize: '0.85rem'
                      }}
                    >
                      <span style={{ flex: 1 }}>{item.name}</span>
                      <input
                        type="number"
                        step="0.01"
                        value={item.price}
                        onChange={(e) => updateItemPrice(item.id, e.target.value)}
                        style={{
                          width: '70px',
                          padding: '3px 6px',
                          borderRadius: '4px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          textAlign: 'right'
                        }}
                      />
                      <span
                        onClick={() =>
                          setParsedItems((prev) =>
                            prev.map((p) => (p.id === item.id ? { ...p, isNonVeg: !p.isNonVeg } : p))
                          )
                        }
                        style={{
                          fontWeight: 700,
                          color: item.isNonVeg ? '#dc2626' : '#16a34a',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.isNonVeg ? '🍗 Non-Veg' : '🥗 Shared'}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeParsedItem(item.id)}
                        title="Remove line"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                          alignItems: 'center'
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={excludeVegetarians}
                    onChange={(e) => setExcludeVegetarians(e.target.checked)}
                  />
                  Exclude Vegetarian Roommates (Non-Veg Item)
                </label>
              )}

              <button type="submit" className="submit-btn" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save & Recalculate Splits'}
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="card">
          <h2><Receipt size={18} /> Logged Flat Expenses</h2>
          {expenses.length === 0 ? (
            <p style={{ color: '#64748b' }}>No expenses logged for this flat yet.</p>
          ) : (
            expenses.map((exp) => (
              <div key={exp.id} className="expense-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                  <span>{exp.title}</span>
                  <span>₹{exp.totalAmountRupees.toFixed(2)}</span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '3px' }}>
                  Paid by {exp.paidByName} • {exp.expenseDate}
                  {exp.utrReference && ` • UTR: ${exp.utrReference}`}
                </div>
                <div className="split-pills">
                  {exp.splitSummary.map((item, i) => (
                    <span key={i} className="pill">{item}</span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'chores' && (
        <div className="card">
          <h2><Droplets size={18} /> Water-Can & Chore Turn Rotation</h2>

          {chores.length === 0 ? (
            <p style={{ color: '#64748b', marginBottom: '14px' }}>
              No rotating chores yet. Add "20L Water Can" or "Garbage & Kitchen" below!
            </p>
          ) : (
            chores.map((c) => (
              <div key={c.id} className="settlement-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>{c.title}</div>
                  <div style={{ fontSize: '0.85rem', color: '#2563eb', fontWeight: 600, marginTop: '3px' }}>
                    Current Turn: {c.currentMemberName}
                  </div>
                  {c.lastCompletedAt && (
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                      Last done: {new Date(c.lastCompletedAt).toLocaleString()}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleCompleteChore(c.id)}
                  className="upi-btn"
                  style={{ border: 'none', cursor: 'pointer' }}
                >
                  <CheckCircle2 size={14} /> Mark Done
                </button>
              </div>
            ))
          )}

          <form onSubmit={handleCreateChore} style={{ marginTop: '16px' }}>
            <div className="form-group">
              <label>Add Rotating Task</label>
              <input
                type="text"
                placeholder="e.g., 20L Water Can Order, Wi-Fi Recharge, Trash"
                value={newChoreTitle}
                onChange={(e) => setNewChoreTitle(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="submit-btn" disabled={submitting}>
              Add to Rotation
            </button>
          </form>
        </div>
      )}

      {activeTab === 'flat' && (
        <>
          <div className="card">
            <h2><Users size={18} /> Current Roommates</h2>
            {members.length === 0 ? (
              <p style={{ color: '#64748b', marginBottom: '12px' }}>No roommates yet. Add one below!</p>
            ) : (
              members.map((m) => (
                <div key={m.id} className="settlement-row">
                  <div>
                    <div style={{ fontWeight: 700 }}>{m.name}</div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b' }}>UPI: {m.upiId}</div>
                  </div>
                  <span className="pill">{m.dietType}</span>
                </div>
              ))
            )}

            <h3 style={{ fontSize: '1rem', marginTop: '18px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <UserPlus size={16} /> Add Roommate
            </h3>
            <form onSubmit={handleAddMember}>
              <div className="form-group">
                <label>Roommate Name</label>
                <input
                  type="text"
                  placeholder="e.g., Tejas"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>UPI ID (for receiving settlements)</label>
                <input
                  type="text"
                  placeholder="e.g., tejas@okaxis"
                  value={memberUpi}
                  onChange={(e) => setMemberUpi(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Diet Type</label>
                <select value={memberDiet} onChange={(e) => setMemberDiet(e.target.value)}>
                  <option value="VEG">VEG (Skipped on Non-Veg bills)</option>
                  <option value="NON_VEG">NON_VEG</option>
                  <option value="EGGETARIAN">EGGETARIAN</option>
                </select>
              </div>
              <button type="submit" className="submit-btn" disabled={submitting}>
                Add Roommate to Flat
              </button>
            </form>
          </div>

          <div className="card">
            <h2><Home size={18} /> My Saved Flats</h2>
            <div className="form-group">
              <label>Switch Flat (only flats unlocked on this device appear here)</label>
              <select value={selectedFlatId} onChange={(e) => setSelectedFlatId(Number(e.target.value))}>
                {savedFlats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} (Code: {f.inviteCode})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => handleLeaveFlat(currentFlat.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#fee2e2',
                color: '#b91c1c',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 12px',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.85rem'
              }}
            >
              <LogOut size={14} /> Remove "{currentFlat.name}" from this device
            </button>

            <form onSubmit={handleJoinByCode} style={{ marginTop: '18px' }}>
              <div className="form-group">
                <label>Join Another Flat (Invite Code + 4-Digit PIN)</label>
                <input
                  type="text"
                  placeholder="6-char Invite Code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  required
                  style={{ marginBottom: '8px' }}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4-digit PIN"
                  value={joinPin}
                  onChange={(e) => setJoinPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  required
                />
              </div>
              <button type="submit" className="submit-btn" style={{ background: '#0f172a' }} disabled={submitting}>
                Unlock & Switch Flat
              </button>
            </form>

            <form onSubmit={handleCreateFlat} style={{ marginTop: '18px' }}>
              <div className="form-group">
                <label>Create Another Private Flat</label>
                <input
                  type="text"
                  placeholder="e.g., Colaba Room 30"
                  value={newFlatName}
                  onChange={(e) => setNewFlatName(e.target.value)}
                  required
                  style={{ marginBottom: '8px' }}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Set 4-digit PIN"
                  value={newFlatPin}
                  onChange={(e) => setNewFlatPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  required
                />
              </div>
              <button type="submit" className="submit-btn" disabled={submitting}>
                Create New Private Flat
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}