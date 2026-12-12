# Kolpo Lipi — Next.js Admin Panel

## আলাদা ইন্টারফেসসমূহ
- `/login` — Firebase Auth অ্যাডমিন লগইন
- `/dashboard` — ৭৫%+ রিড, আয় ও পেন্ডিং কাজের সারসংক্ষেপ
- `/users` — সাধারণ পাঠক (Reader) ম্যানেজমেন্ট, ব্লক/আনব্লক ও Writer রোল প্রদান
- `/writers` — রাইটার (Writer) অ্যাপ্রুভাল, ৭৫%+ রিড আয় ও ব্যালেন্স নিয়ন্ত্রণ
- `/chapters` — Pending / Approved / Rejected আলাদা ট্যাবে পর্ব মডারেশন
- `/payouts` — উইথড্র রিকোয়েস্ট পেমেন্ট ও রিফান্ড
- `/notifications` — সব ইউজার বা নির্দিষ্ট ইউজার/রাইটারকে ডীপ-লিংকসহ নোটিফিকেশন
- `/settings` — প্রতি ১,০০০ রিডে আয়, ৭৫% ভিউ থ্রেশহোল্ড ও গ্লোবাল অ্যাপ সেটিংস

## Vercel-এ ডিপ্লয় করার নিয়ম
1. Firebase Console -> **Authentication -> Sign-in method** থেকে **Email/Password** চালু করে আপনার অ্যাডমিন ইমেইল তৈরি করুন।
2. প্রজেক্টটি GitHub-এ আপলোড করে Vercel-এ ইম্পোর্ট করুন।
3. Vercel Environment Variables-এ `NEXT_PUBLIC_ADMIN_EMAILS` সেট করে আপনার অ্যাডমিন ইমেইল দিন (যেমন: `admin@kolpolipi.com`)।
4. Deploy চাপুন।
