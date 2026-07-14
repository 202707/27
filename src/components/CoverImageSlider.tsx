import { component$, $, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";

const { spacing, borderRadius, transitions } = designSystem;

interface SliderImage {
  h2?: string;
  text?: string;
  buttonText?: string;
  buttonUrl?: string;
  imageUrl?: string;
  mobileImageUrl?: string;
}

interface CoverImageSliderProps {
  images: SliderImage[];
  editable?: boolean;
}

const SLIDER_STYLES = `
  .landing-slider {
    position: relative;
    width: 100%;
    overflow: hidden;
    border-radius: ${borderRadius.xl};
    background: var(--surface-2);
  }

  .slider-track {
    display: flex;
    transition: transform ${transitions.normal};
  }

  .slider-slide {
    flex: 0 0 100%;
    width: 100%;
    position: relative;
    min-height: 28rem;
  }

  .slider-slide img {
    width: 100%;
    height: auto;
    display: block;
  }

  .slider-slide.no-image {
    min-height: 30rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--surface-2);
    padding: 1rem;
    box-sizing: border-box;
  }

  .slider-slide.no-image .slider-overlay {
    position: static;
    background: transparent;
    padding: 0;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }

  .slider-slide.no-image h2 {
    color: var(--text-primary) !important;
  }

  .slider-slide.no-image p {
    color: var(--text-secondary) !important;
  }

  .slider-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.6));
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 3rem;
    text-align: center;
    gap: 1rem;
    pointer-events: none;
  }

  .slider-overlay h2 {
    font-size: 2.5rem;
    font-weight: 500;
    margin: 0;
    line-height: 40px;
    color: #FFFFFF;
    pointer-events: auto;
  }

  .slider-overlay p {
    font-size: 1.125rem;
    line-height: 20px;
    margin: 0;
    color: #FFFFFF;
    pointer-events: auto;
  }

  .slider-overlay a.slider-button,
  .slider-overlay button.slider-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 1.5rem;
    height: 2.5rem;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    text-decoration: none;
    border: none;
    border-radius: 0.5rem;
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
    transition: all ${transitions.fast};
    pointer-events: auto;
  }

  .slider-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    padding: 0;
    width: 40px;
    height: 40px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 20;
    opacity: 0;
    transition: opacity ${transitions.normal};
  }

  .slider-nav svg {
    width: 40px;
    height: 40px;
  }

  .slider-nav.prev {
    left: ${spacing.md};
  }

  .slider-nav.next {
    right: ${spacing.md};
  }

  .landing-slider:hover .slider-nav {
    opacity: 1;
  }

  .slider-controls {
    position: absolute;
    bottom: ${spacing.lg};
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: ${spacing.sm};
    z-index: 10;
  }

  .slider-dot {
    width: 16px;
    height: 16px;
    border-radius: ${borderRadius.full};
    background: rgba(255, 255, 255, 0.5);
    border: 1px solid var(--border);
    cursor: pointer;
    transition: all ${transitions.fast};
    padding: 0;
  }

  .slider-dot.active {
    background: var(--button-primary-bg);
    border: 1px solid var(--border);
  }

  @media (max-width: 768px) {
    .slider-slide {
      min-height: auto;
    }

    .slider-slide.no-image {
      padding: 1rem;
      min-height: 20rem;
    }

    .slider-overlay h2 {
      font-size: 1.5rem;
      line-height: 28px;
    }

    .slider-overlay p {
      font-size: 1rem;
      line-height: 1.5;
    }
    
    .slider-overlay a.slider-button,
    .slider-overlay button.slider-button {
      padding: 0 1.25rem;
    }
  }
`;

export const CoverImageSlider = component$<CoverImageSliderProps>(({ images, editable }) => {
  useStylesScoped$(SLIDER_STYLES);
  
  const currentSlide = useSignal(0);

  const goToSlide = $((index: number) => {
    currentSlide.value = index;
  });

  const nextSlide = $(() => {
    currentSlide.value = (currentSlide.value + 1) % images.length;
  });

  const prevSlide = $(() => {
    currentSlide.value = currentSlide.value === 0 ? images.length - 1 : currentSlide.value - 1;
  });

  if (!images || images.length === 0) {
    return null;
  }

  return (
    <div class="landing-slider">
      <div class="slider-track" style={`transform: translateX(-${currentSlide.value * 100}%)`}>
        {images.map((slide, index) => {
          const hasImage = !!slide.imageUrl;
          const hasContent = slide.h2 || slide.text || slide.buttonText;
          const hasButton = slide.buttonText && slide.buttonUrl;
          const slideClickable = slide.buttonUrl && !hasButton;

          return (
            <div key={index} class={`slider-slide ${!hasImage ? 'no-image' : ''}`}>
              {hasImage ? (
                <>
                  {slideClickable && !editable ? (
                    <a href={slide.buttonUrl} target={slide.buttonUrl!.startsWith('http') ? '_blank' : '_self'} rel={slide.buttonUrl!.startsWith('http') ? 'noopener noreferrer' : undefined} style="display: block; width: 100%;">
                      <picture>
                        {slide.mobileImageUrl && (
                          <source media="(max-width: 768px)" srcset={slide.mobileImageUrl} />
                        )}
                        <img data-field={`images.${index}.imageUrl`} data-element-type="image" src={slide.imageUrl} alt={slide.h2 || 'Slide image'} loading="lazy" width="1200" height="600" />
                      </picture>
                    </a>
                  ) : (
                    <picture>
                      {slide.mobileImageUrl && (
                        <source media="(max-width: 768px)" srcset={slide.mobileImageUrl} />
                      )}
                      <img data-field={`images.${index}.imageUrl`} data-element-type="image" src={slide.imageUrl} alt={slide.h2 || 'Slide image'} loading="lazy" width="1200" height="600" style={editable ? 'cursor: pointer;' : ''} />
                    </picture>
                  )}
                  {(hasContent || editable) && (
                    <div class="slider-overlay">
                      {(slide.h2 || editable) && <h2 data-field={`images.${index}.h2`} style={editable ? 'cursor: text;' : ''}>{slide.h2 || "Heading"}</h2>}
                      {(slide.text || editable) && <p data-field={`images.${index}.text`} style={editable ? 'cursor: text;' : ''}>{slide.text || "Text"}</p>}
                      {(hasButton || editable) && (
                        <a data-field={`images.${index}.buttonText`} data-element-type="button" data-link-field={`images.${index}.buttonUrl`} class="slider-button" href={!editable ? slide.buttonUrl! : '#'} target={!editable && slide.buttonUrl?.startsWith('http') ? '_blank' : '_self'} rel={!editable && slide.buttonUrl?.startsWith('http') ? 'noopener noreferrer' : undefined} onClick$={(e) => editable && e.preventDefault()} style={editable ? 'cursor: text;' : 'cursor: pointer;'}>
                          {slide.buttonText || "Button"}
                        </a>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div class="slider-overlay">
                  {(slide.h2 || editable) && <h2 data-field={`images.${index}.h2`} style={editable ? 'cursor: text;' : ''}>{slide.h2 || "Heading"}</h2>}
                  {(slide.text || editable) && <p data-field={`images.${index}.text`} style={editable ? 'cursor: text;' : ''}>{slide.text || "Text"}</p>}
                  {(hasButton || editable) && (
                    <a data-field={`images.${index}.buttonText`} data-element-type="button" data-link-field={`images.${index}.buttonUrl`} class="slider-button" href={!editable ? slide.buttonUrl! : '#'} target={!editable && slide.buttonUrl?.startsWith('http') ? '_blank' : '_self'} rel={!editable && slide.buttonUrl?.startsWith('http') ? 'noopener noreferrer' : undefined} onClick$={(e) => editable && e.preventDefault()} style={editable ? 'cursor: text;' : 'cursor: pointer;'}>
                      {slide.buttonText || "Button"}
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {images.length > 1 && (
        <>
          <button 
            type="button" 
            class="slider-nav prev" 
            onClick$={prevSlide} 
            aria-label="Previous"
          >
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="20" cy="20" r="14" fill="var(--surface-2)" stroke="var(--border)" stroke-width="1" />
              <path d="M22 26l-6-6 6-6" stroke="var(--text-secondary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          
          <button 
            type="button" 
            class="slider-nav next" 
            onClick$={nextSlide} 
            aria-label="Next"
          >
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="20" cy="20" r="14" fill="var(--surface-2)" stroke="var(--border)" stroke-width="1" />
              <path d="M18 14l6 6-6 6" stroke="var(--text-secondary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div class="slider-controls">
            {images.map((_, index) => (
              <button
                key={index}
                type="button"
                class={`slider-dot ${currentSlide.value === index ? "active" : ""}`}
                onClick$={() => goToSlide(index)}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
});
