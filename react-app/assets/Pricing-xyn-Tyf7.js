import{I as e,M as t,R as n,a as r,i,j as a,t as o}from"./index-CHwwUDIP.js";import{i as s,n as c,r as l,t as u}from"./chevron-right-CQyCV2bu.js";var d={name:`arrow-down`,size:24,node:[[`path`,{d:`M12 5v14`,key:`s699le`}],[`path`,{d:`m19 12-7 7-7-7`,key:`1idqje`}]]};d.node;var f=i(d),p=n(e(),1),m=a();function h({title:e,imageSrc:t,bgColor:n=`rgba(252, 230, 216, 0.4)`,textColor:r=`#F25C05`,tabIndex:i=0}){let[a,o]=(0,p.useState)(!1);return(0,m.jsxs)(m.Fragment,{children:[(0,m.jsx)(`style`,{children:`
          @keyframes pulseGlow {
            0% { box-shadow: 0 8px 32px 0 rgba(242, 92, 5, 0.15), 0 0 15px rgba(242, 92, 5, 0.2), inset 0 0 0 1px rgba(255,255,255,0.3); }
            50% { box-shadow: 0 8px 32px 0 rgba(242, 92, 5, 0.3), 0 0 35px rgba(242, 92, 5, 0.5), inset 0 0 0 1px rgba(255,255,255,0.5); }
            100% { box-shadow: 0 8px 32px 0 rgba(242, 92, 5, 0.15), 0 0 15px rgba(242, 92, 5, 0.2), inset 0 0 0 1px rgba(255,255,255,0.3); }
          }
          @keyframes serviceCardFloat {
            0%, 100% { translate: 0 0; }
            50% { translate: 0 -12px; }
          }
          .service-image-card:focus-visible {
            outline: 3px solid #f25c05;
            outline-offset: 4px;
          }
          @media (prefers-reduced-motion: reduce) {
            .service-image-card { animation: none !important; transition: none !important; }
          }
        `}),(0,m.jsxs)(`div`,{className:`service-image-card`,onMouseEnter:()=>o(!0),onMouseLeave:()=>o(!1),onFocus:()=>o(!0),onBlur:()=>o(!1),tabIndex:i,"aria-label":e,style:{backgroundColor:n,backdropFilter:`blur(25px)`,WebkitBackdropFilter:`blur(25px)`,border:`1px solid rgba(255, 255, 255, 0.6)`,borderRadius:`45px`,padding:`24px`,display:`flex`,flexDirection:`column`,justifyContent:`center`,alignItems:`center`,width:`100%`,minHeight:`100%`,maxWidth:`920px`,boxSizing:`border-box`,margin:`0 auto`,position:`relative`,overflow:`hidden`,cursor:`pointer`,transition:`all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)`,transform:a?`scale(1.02) rotateX(2deg) rotateY(2deg)`:`scale(1) rotateX(0) rotateY(0)`,animation:a?`serviceCardFloat 2.4s ease-in-out infinite, pulseGlow 2s ease-in-out infinite`:`none`,boxShadow:a?``:`0 10px 30px rgba(0,0,0,0.03)`},children:[(0,m.jsx)(`div`,{style:{width:`90%`,aspectRatio:`16 / 11`,borderRadius:`35px`,overflow:`hidden`,marginBottom:`12px`,backgroundColor:`transparent`,border:`1px solid rgba(255,255,255,0.4)`,transform:a?`scale(1.04)`:`scale(1)`,transition:`transform 0.65s cubic-bezier(0.2, 0.8, 0.2, 1)`},children:(0,m.jsx)(`img`,{src:t,alt:e||`Digital marketing service`,style:{width:`100%`,height:`100%`,objectFit:`cover`,mixBlendMode:`multiply`}})}),(0,m.jsx)(`h3`,{style:{padding:`0 8px`,fontFamily:`'Oswald', sans-serif`,fontSize:`20px`,fontWeight:`700`,color:r,textAlign:`center`,lineHeight:`1.1`,margin:`0`,textTransform:`uppercase`,letterSpacing:`0px`,textShadow:a?`0px 0px 15px rgba(242, 92, 5, 0.4)`:`none`,transform:a?`translateY(-5px)`:`translateY(0)`,transition:`all 0.4s ease`},children:(0,m.jsx)(`span`,{style:{whiteSpace:`pre-line`},children:e})})]})]})}function g({title:e,imageSrc:t=`/images/Socialmediamarketing.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function _({title:e,imageSrc:t=`/images/Geo.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function v({title:e,imageSrc:t=`/images/Appdevelopment.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function y({title:e,imageSrc:t=`/images/Seo.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function b({title:e,imageSrc:t=`/images/WebDeveloper.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function x({title:e,imageSrc:t=`/images/EmailMarketing.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function S({title:e,imageSrc:t=`/images/MetaAds.jpg`,...n}){return(0,m.jsx)(h,{title:e,imageSrc:t,...n})}function C({children:e,label:t=`Service cards`}){let n=p.Children.toArray(e),[r,i]=(0,p.useState)(Math.floor(n.length/2)),[a,o]=(0,p.useState)(100),s=(0,p.useRef)(null);(0,p.useEffect)(()=>{let e=()=>{let e=s.current?.clientWidth??window.innerWidth,t=window.innerWidth,n=t<=600?Math.max(190,Math.min(220,t*.6)):Math.max(260,Math.min(360,t*.28)),r=Math.max(0,(e-n-24)/6),i=t<=600?e*.16:e*.09;o(Math.min(i,r))};return e(),window.addEventListener(`resize`,e),()=>window.removeEventListener(`resize`,e)},[]);let c=e=>{n.length&&i((e+n.length)%n.length)};return(0,m.jsxs)(`section`,{className:`service-carousel`,"aria-label":t,children:[(0,m.jsx)(`style`,{children:`
        .service-carousel {
          --fan-card-width: clamp(220px, 24vw, 300px);
          width: 100%;
          max-width: 1320px;
          margin: 0 auto;
          padding: 12px 0;
          box-sizing: border-box;
          overflow: hidden;
          background: transparent;
        }
        
        .service-carousel__stage {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          height: clamp(320px, 40vw, 480px);
          min-height: 320px;
          overflow: hidden;
          isolation: isolate;
          perspective: 1200px;
        }
        
        .service-carousel__slide {
          position: absolute;
          left: 50%;
          top: 50%;
          width: var(--fan-card-width);
          height: min(72%, 320px);
          min-height: 210px;
          transform-origin: 50% 100%;
          transition: transform 450ms cubic-bezier(.2,.75,.25,1), opacity 350ms ease, filter 350ms ease;
          cursor: pointer;
        }
        
        .service-carousel__slide > * { width: 100%; height: 100%; border-radius: 20px; }
        .service-carousel__slide.is-active { cursor: default; }

        @media (max-width: 600px) {
          .service-carousel { --fan-card-width: clamp(170px, 52vw, 195px); }
          .service-carousel__stage { height: 300px; }
          .service-carousel__slide { height: 68%; min-height: 180px; }
        }
        
        @media (prefers-reduced-motion: reduce) {
          .service-carousel__slide { transition: none; }
        }
      `}),(0,m.jsx)(`div`,{className:`service-carousel__stage`,ref:s,role:`list`,"aria-label":t,"aria-roledescription":`carousel`,tabIndex:0,onKeyDown:e=>{e.key===`ArrowLeft`?(e.preventDefault(),c(r-1)):e.key===`ArrowRight`&&(e.preventDefault(),c(r+1))},children:n.map((e,t)=>{let i=t-r,o=Math.abs(i),l=o<=3,u=i*8,d=i*a,f=s.current?.clientHeight??400,m=window.innerWidth<=600?f*.8:Math.min(f*.85,380),h=Math.max(0,(f-m)/2-2)*(o/3)**2,g=Math.max(.75,1-o*.08),_=n.length-o,v=p.isValidElement(e.props.children)?p.cloneElement(e.props.children,{tabIndex:l?void 0:-1,onClick:n=>{e.props.children.props.onClick?.(n),t!==r&&(n.preventDefault(),c(t))}}):e.props.children;return p.cloneElement(e,{key:e.key??t,children:v,className:`${e.props.className||``} service-carousel__slide${t===r?` is-active`:``}`,style:{...e.props.style,zIndex:_,opacity:l?Math.max(.6,1-o*.15):0,pointerEvents:l?`auto`:`none`,transform:`translate(-50%, -50%) translate(${d}px, ${h}px) rotate(${u}deg) scale(${g})`,filter:t===r?`none`:`brightness(${Math.max(.7,1-o*.15)}) grayscale(0.2)`},"aria-hidden":t!==r,"aria-current":t===r?`true`:void 0})})})]})}var w=[{id:`social`,title:`SOCIAL MEDIA MARKETING`,to:`/services/social-media-marketing`,Card:g},{id:`geo`,title:`GEO`,to:`/services/geo-aeo-services`,Card:_},{id:`app-development`,title:`APP DESIGN & DEVELOPMENT`,to:`/services/app-development`,Card:v},{id:`seo`,title:`SEO`,to:`/services/seo-service`,Card:y},{id:`web-development`,title:`WEB & APP DEVELOPMENT`,to:`/services/web-design-development`,Card:b},{id:`email`,title:`EMAIL MARKETING`,to:`/services/email-marketing`,Card:x},{id:`meta-ads`,title:`META ADS`,to:`/services/ppc-google-ads`,Card:S}],T=[{title:`PPC & GOOGLE ADS`,description:`Reach potential customers with targeted campaigns designed to drive relevant traffic, generate leads, and support business growth.`,image:`/images/package 1.jpg`,price:`Custom Pricing`,action:`GET PPC`},{title:`SEO & LOCAL SEO`,planKey:`seo`,description:`Improve your Google rankings, attract organic traffic, and reach more potential customers.`,image:`/images/Seo.jpg`,price:`₹9,999 / month`,action:`GET SEO`},{title:`GEO & AI SEARCH OPTIMIZATION`,description:`Improve your brand’s visibility across AI powered search platforms with practical GEO and AI search strategies.`,image:`/images/pakcage 3.jpg`,price:`Custom Pricing`,action:`GET GEO`},{title:`WEB DESIGN & DEVELOPMENT`,description:`Create a modern, responsive website that reflects your brand and helps turn visitors into customers.`,image:`/images/WebDeveloper.jpg`,price:`Custom Pricing`,action:`GET WEB DEVELOPMENT`},{title:`SOCIAL MEDIA MARKETING`,description:`Build a stronger social presence with engaging content, creative campaigns, and consistent management.`,image:`/images/Socialmediamarketing.jpg`,price:`Custom Pricing`,action:`GET SOCIAL MEDIA`},{title:`APP & SOFTWARE DEVELOPMENT`,description:`Bring your ideas to life with custom mobile applications and software designed around your business needs.`,image:`/images/package 5.jpg`,price:`Custom Pricing`,action:`GET APP DEVELOPMENT`},{title:`CONTENT & VIDEO MARKETING`,description:`Connect with your audience through useful content, engaging videos, and creative storytelling.`,image:`/images/package 6.jpg`,price:`Custom Pricing`,action:`GET CONTENT MARKETING`},{title:`EMAIL MARKETING`,planKey:`email_marketing`,description:`Build stronger customer relationships with personalized email campaigns that encourage engagement and nurture leads.`,image:`/images/package 8.jpg`,price:`₹8,999 / month`,action:`GET EMAIL MARKETING`}],E={"Starter Growth":`starter_growth`,"Business Growth":`business_growth`,"Business Scale":`business_scale`},D=[{name:`Starter Growth`,subtitle:`For startups and small businesses building their online presence.`,price:`$299`,highlight:`#4388b9`,groups:[{title:`SEO`,items:[`Keyword research - up to 10 target keywords`,`On-page SEO for up to 5 pages`,`Website SEO audit`,`Google Search Console setup`,`Google Analytics 4 setup`,`Basic technical SEO`,`Monthly performance report`]},{title:`Social Media Marketing`,items:[`8 creative posts per month`,`4 reels per month`,`Facebook and Instagram management`,`Captions and hashtags`,`Monthly content calendar`]},{title:`Additional`,items:[`Google Business Profile optimization`,`Basic competitor analysis`,`Monthly strategy consultation`]}]},{name:`Business Growth`,subtitle:`For established businesses looking to generate more traffic, leads, and brand awareness.`,price:`$499`,highlight:`#35a36f`,recommended:!0,groups:[{title:`SEO`,items:[`Keyword research - up to 20 target keywords`,`On-page SEO for up to 10 pages`,`Technical SEO optimization`,`2 SEO blogs per month`,`Quality link-building outreach`,`Competitor analysis`,`Local SEO optimization`,`Monthly ranking and traffic report`]},{title:`Social Media Marketing`,items:[`12 creative posts per month`,`6 reels per month`,`8 stories per month`,`Facebook, Instagram, and LinkedIn`,`Captions, hashtags, and engagement monitoring`]},{title:`Google Ads`,items:[`Campaign setup and management`,`Keyword and audience targeting`,`Ad copy creation`,`Conversion tracking setup`,`Monthly optimization and reporting`,`Dedicated account coordinator`,`Monthly strategy call`]}]},{name:`Business Scale`,subtitle:`For ambitious brands ready to expand digital reach and customer acquisition.`,price:`$899`,highlight:`#648bb8`,groups:[{title:`SEO + AI Search`,items:[`Keyword research - up to 35 target keywords`,`On-page SEO for up to 20 pages`,`Advanced technical SEO`,`4 SEO blogs per month`,`Quality link-building outreach`,`Competitor gap analysis`,`Local SEO optimization`,`AI search visibility audit`]},{title:`Social Media Marketing`,items:[`16 creative posts per month`,`8 reels per month`,`12 stories per month`,`4 social platforms`,`Content strategy and calendar`,`Community engagement`,`Campaign-based creatives`]},{title:`Google & Meta Ads`,items:[`Up to 3 active campaigns`,`Google Ads and Meta Ads management`,`Audience research and retargeting`,`Landing page recommendations`,`Conversion tracking and optimization`,`Monthly growth report`,`Dedicated account manager`,`Monthly strategy meeting`]}]}];function O({plan:e}){return(0,m.jsxs)(`article`,{className:`growth-plan${e.recommended?` growth-plan--recommended`:``}`,style:{"--plan-accent":e.highlight},children:[e.recommended&&(0,m.jsx)(`div`,{className:`growth-plan__ribbon`,children:`MOST RECOMMENDED`}),(0,m.jsxs)(`header`,{className:`growth-plan__header`,children:[(0,m.jsx)(`h3`,{children:e.name}),(0,m.jsx)(`p`,{children:e.subtitle})]}),(0,m.jsxs)(`div`,{className:`growth-plan__price`,children:[(0,m.jsx)(`strong`,{children:e.price}),(0,m.jsx)(`span`,{children:`/ month`})]}),(0,m.jsx)(`div`,{className:`growth-plan__body`,children:e.groups.map(e=>(0,m.jsxs)(`section`,{className:`growth-plan__group`,children:[(0,m.jsx)(`h4`,{children:e.title}),(0,m.jsx)(`ul`,{children:e.items.map(e=>(0,m.jsxs)(`li`,{children:[(0,m.jsx)(l,{size:13,"aria-hidden":`true`}),` `,(0,m.jsx)(`span`,{children:e})]},e))})]},e.title))}),(0,m.jsxs)(t,{className:`growth-plan__button`,to:`/payment?plan=${E[e.name]}`,children:[`Get `,e.name,` `,(0,m.jsx)(s,{size:15})]})]})}function k(){let e=(0,p.useRef)(null),n=t=>{let n=e.current;if(!n)return;let r=n.querySelector(`.offer-card`);n.scrollBy({left:t*((r?.getBoundingClientRect().width??320)+22),behavior:`smooth`})};return(0,m.jsxs)(`div`,{className:`pricing-page`,children:[(0,m.jsx)(`style`,{children:`
        .pricing-page {
          --price-orange: #ff6500;
          --price-ink: #343434;
          min-height: 100vh;
          overflow: hidden;
          color: var(--price-ink);
          background-color: #fffdfa;
          background-image: linear-gradient(rgba(255, 126, 57, .13) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 126, 57, .13) 1px, transparent 1px);
          background-size: 64px 64px;
          font-family: Inter, Arial, sans-serif;
        }
        .pricing-content { width: min(1220px, calc(100% - 48px)); margin: 0 auto; }
        .service-carousel__link { display: block; width: 100%; height: 100%; border-radius: inherit; color: inherit; text-decoration: none; }
        .pricing-hero { padding: 145px 0 48px; text-align: center; }
        .pricing-hero h1 {
          margin: 0 auto 10px;
          color: #ff7a1a;
          font-family: Karantina, Impact, 'Arial Narrow', sans-serif;
          font-size: clamp(72px, 12vw, 150px);
          width: fit-content;
          font-weight: 400;
          line-height: .7;
          letter-spacing: .025em;
          position: relative;
          isolation: isolate;
          text-shadow: none;
        }
        .pricing-hero h1::after {
          content: "SERVICES";
          position: absolute;
          inset: 0;
          z-index: -1;
          color: rgba(237, 93, 16, .82);
          filter: blur(15px);
          transform: translateY(18px);
          -webkit-mask-image: linear-gradient(to bottom, transparent 38%, #000 72%);
          mask-image: linear-gradient(to bottom, transparent 38%, #000 72%);
          pointer-events: none;
        }
        .pricing-hero__carousel { margin-top: clamp(-92px, -6.5vw, -40px); }
        .package-section { padding: 24px 0 56px; }
        .package-section__heading { display: flex; align-items: center; gap: 18px; margin-bottom: 26px;  }
        .package-section__heading h2 {
          margin: 0; padding: 8px 30px 10px; border-radius: 0 36px 0 0;
          background: var(--price-orange); color: white; font-size: clamp(30px, 4.2vw, 58px);
          font-weight: 900; line-height: 1.05; text-transform: uppercase;
        }
        .package-section__arrows { display: flex; gap: 10px; margin-left: auto; }
        .package-section__arrows button {
          display: grid; width: 50px; height: 50px; place-items: center; border: 0; border-radius: 50%;
          background: #e97817; color: white; cursor: pointer; transition: transform .2s ease, background .2s ease;
        }
        .package-section__arrows button:hover { transform: scale(1.06); background: #cf5600; }
        .offer-track { display: grid; grid-auto-columns: calc((100% - 44px) / 3); grid-auto-flow: column; gap: 22px; overflow-x: auto; padding: 2px 2px 16px; scroll-snap-type: x mandatory; scrollbar-color: #ff8a3d #ffe9d9; }
        .offer-card { min-width: 0; overflow: hidden; border: 1.5px solid #f4771a;  border-top-width: 3px; border-bottom-width: 3px; border-radius: 50px 50px 50px 50px; background: rgba(255,255,255,.91); scroll-snap-align: start; text-align: center; }
        .offer-card__title { min-height: 88px; display: grid; place-items: center; padding: 20px 18px 8px; color: #f16600; font-size: clamp(21px, 2.2vw, 30px); font-weight: 800; line-height: 1.1; }
        .offer-card__copy { min-height: 80px; padding: 0 22px; font-size: 15px; line-height: 1.5; }
        .offer-card__image { display: grid; width: calc(100% - 40px); height: 240px; margin: 10px 20px 0; box-sizing: border-box; place-items: center; overflow: hidden; border-radius: 25px; background: #fff4ec; }
        .offer-card__image img { display: block; width: 100%; height: 100%; padding: 12px; box-sizing: border-box; object-fit: contain; }
        .offer-card__price { margin: 14px 10px 10px; font-size: clamp(22px, 2vw, 30px); font-weight: 850; }
        .offer-card__button { display: inline-flex; min-width: 130px; align-items: center; justify-content: center; margin: 0 auto 24px; border-radius: 999px; background: var(--price-orange); padding: 9px 22px; color: white; font-size: 15px; font-weight: 800; text-decoration: none; }
        .offer-card__button:hover { background: #d95200; }
        .growth-section { position: relative; padding: 40px 0 76px; }
        .growth-section__title { margin: 0 auto 38px; text-align: center; font-size: clamp(30px, 4.5vw, 56px); font-weight: 950; line-height: .98; letter-spacing: -.035em; text-transform: uppercase; }
        .growth-plans { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 22px; }
        .growth-plan { position: relative; display: flex; min-width: 0; flex-direction: column; overflow: visible; border: 2px solid var(--plan-accent); border-radius: 52px; background: rgba(255,255,255,.96); box-shadow: 0 9px 20px rgba(32, 43, 62, .09); }
        .growth-plan__header { min-height: 76px; padding: 13px 18px 10px; border-radius: 50px 50px 50px 50px; background: #ff9141; color: white; text-align: center; }
        .growth-plan--recommended .growth-plan__header { background: #ff6500; }
        .growth-plan__header h3 { margin: 0; font-size: clamp(23px, 2.4vw, 30px); font-weight: 850; line-height: 1.1; }
        .growth-plan__header p { margin: 6px 0 0; font-size: 13px; line-height: 1.35; color: rgba(255,255,255,.92); }
        .growth-plan__price { display: flex; align-items: baseline; justify-content: center; gap: 5px; padding: 12px 8px 10px; color: #e85b00; }
        .growth-plan__price strong { font-size: clamp(28px, 2.8vw, 38px); font-weight: 950; }
        .growth-plan__price span { font-size: 15px; font-weight: 700; }
        .growth-plan__ribbon { position: absolute; z-index: 2; top: 114px; right: 12px; border-radius: 99px; background: #dff4e8; padding: 4px 10px; color: #28774e; font-size: 9px; font-weight: 850; }
        .growth-plan__body { padding: 0 18px 8px; }
        .growth-plan__group { margin: 0 0 13px; }
        .growth-plan__group h4 { margin: 0 0 6px; font-size: 14px; font-weight: 850; }
        .growth-plan__group ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
        .growth-plan__group li { display: flex; align-items: flex-start; gap: 6px; color: #e36416; font-size: 15px; line-height: 1.4; }
        .growth-plan__group li svg { flex: 0 0 auto; margin-top: 0; color: #2e9861; }
        .growth-plan__button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; align-self: center; margin: auto 12px 14px; border-radius: 99px; background: #555; padding: 10px 20px; color: #fff; font-size: 14px; font-weight: 800; text-decoration: none; }
        .growth-plan--recommended .growth-plan__button { background: #16864c; }
        .growth-plan__button:hover { filter: brightness(.92); }
        .plan-scroll-cue { position: absolute; left: 0; top: 50%; writing-mode: vertical-rl; transform: rotate(180deg); display: inline-flex; align-items: center; gap: 9px; border-radius: 99px; background: #ff791e; padding: 12px 7px; color: white; font-size: 10px; font-weight: 800; text-decoration: none; }
        .pricing-cta { position: relative; margin-top: 12px; border-top: 8px solid transparent; border-image: repeating-linear-gradient(135deg, #ff6a00 0 10px, #fff 10px 20px) 8; background: rgba(255,255,255,.7); padding: 34px 20px 42px; text-align: center; }
        .pricing-cta h2 { margin: 0 0 14px; font-size: clamp(27px, 3vw, 40px); font-weight: 900; }
        .pricing-cta a { display: inline-block; margin-bottom: 10px; border-radius: 99px; background: var(--price-orange); padding: 11px 34px; color: #fff; font-weight: 850; text-decoration: none; }
        .pricing-cta p { margin: 0; font-size: 14px; }
        @media (max-width: 900px) {
          .growth-plans { grid-template-columns: 1fr 1fr; }
          .growth-plan:last-child { grid-column: 1 / -1; max-width: 520px; width: 100%; justify-self: center; }
          .growth-plan__group li { font-size: 14px; }
          .plan-scroll-cue { display: none; }
        }
        @media (max-width: 620px) {
          .pricing-content { width: min(100% - 28px, 520px); }
          .pricing-hero { padding-top: 118px; }
          .pricing-hero h1 { font-size: clamp(72px, 18vw, 112px); }
          .package-section__heading { align-items: flex-end; gap: 8px; }
          .package-section__heading h2 { padding: 10px 16px; font-size: 28px; }
          .package-section__arrows button { width: 40px; height: 40px; }
          .offer-track { grid-auto-columns: minmax(250px, 86vw); }
          .growth-plans { grid-template-columns: 1fr; }
          .growth-plan:last-child { grid-column: auto; }
          .growth-plan__group li { font-size: 34px; }
          .growth-plan__ribbon { top: 118px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .package-section__arrows button { transition: none; }
        }
      `}),(0,m.jsx)(o,{theme:`light`}),(0,m.jsxs)(`main`,{children:[(0,m.jsxs)(`section`,{className:`pricing-hero`,children:[(0,m.jsx)(`div`,{className:`pricing-content`,children:(0,m.jsx)(`h1`,{children:`SERVICES`})}),(0,m.jsx)(`div`,{className:`pricing-hero__carousel pricing-content`,children:(0,m.jsx)(C,{label:`Digital growth services`,children:w.map(({id:e,title:n,to:r,Card:i})=>(0,m.jsx)(`div`,{className:`service-carousel__slide`,role:`listitem`,children:(0,m.jsx)(t,{className:`service-carousel__link`,to:r,"aria-label":`View ${n} services`,children:(0,m.jsx)(i,{title:n,tabIndex:-1})})},e))})})]}),(0,m.jsxs)(`section`,{className:`package-section pricing-content`,"aria-labelledby":`package-heading`,children:[(0,m.jsxs)(`div`,{className:`package-section__heading`,children:[(0,m.jsx)(`h2`,{id:`package-heading`,children:`Our Packages`}),(0,m.jsxs)(`div`,{className:`package-section__arrows`,children:[(0,m.jsx)(`button`,{type:`button`,"aria-label":`Previous packages`,onClick:()=>n(-1),children:(0,m.jsx)(c,{})}),(0,m.jsx)(`button`,{type:`button`,"aria-label":`Next packages`,onClick:()=>n(1),children:(0,m.jsx)(u,{})})]})]}),(0,m.jsx)(`div`,{className:`offer-track`,ref:e,children:T.map(e=>(0,m.jsxs)(`article`,{className:`offer-card`,children:[(0,m.jsx)(`h3`,{className:`offer-card__title`,children:e.title}),(0,m.jsx)(`p`,{className:`offer-card__copy`,children:e.description}),(0,m.jsx)(`div`,{className:`offer-card__image`,children:(0,m.jsx)(`img`,{src:e.image,alt:``,loading:`lazy`})}),(0,m.jsx)(`p`,{className:`offer-card__price`,children:e.price}),(0,m.jsx)(t,{className:`offer-card__button`,to:e.price===`Custom Pricing`?`/contact-us`:`/payment?plan=${e.planKey}`,children:e.action})]},e.title))})]}),(0,m.jsxs)(`section`,{className:`growth-section pricing-content`,"aria-labelledby":`growth-heading`,children:[(0,m.jsxs)(`a`,{href:`#pricing-plans`,className:`plan-scroll-cue`,children:[(0,m.jsx)(`span`,{children:`MORE PACKAGES`}),(0,m.jsx)(f,{size:14})]}),(0,m.jsxs)(`h2`,{id:`growth-heading`,className:`growth-section__title`,children:[`One goal.`,(0,m.jsx)(`br`,{}),`Three ways to grow.`]}),(0,m.jsx)(`div`,{id:`pricing-plans`,className:`growth-plans`,children:D.map(e=>(0,m.jsx)(O,{plan:e},e.name))})]}),(0,m.jsxs)(`section`,{className:`pricing-cta`,children:[(0,m.jsx)(`h2`,{children:`Have Questions? Let’s Talk!`}),(0,m.jsx)(`a`,{href:`tel:+919289883156`,children:`CALL US TODAY`}),(0,m.jsx)(`p`,{children:`Need help choosing the right plan? Our team is ready to help.`})]})]}),(0,m.jsx)(r,{})]})}export{k as default};